import { intervalTiming, modeOf, type SessionBundle } from '../domain/session';
import type {
  BehaviorCode,
  Case,
  Id,
  MethodId,
  Phase,
  Protocol,
  SessionFilter,
  Subject,
  VariableValue,
} from '../domain/types';
import type { Step } from './sequential';
import { max, mean, median, min, sd, sum } from './stats';
import { episodesOf, exposureMs, summarize, type CodeSummary } from './summary';

/** Dades d'un cas que ja han passat els filtres, per ordre de data. */
export interface Dataset {
  case: Case;
  bundles: SessionBundle[];
  subjects: Subject[];
  phases: Phase[];
  /** Codis de tots els protocols de les sessions; de cada codi, la versió més recent. */
  codes: BehaviorCode[];
  /** Subjecte triat, o null per a tots. */
  subjectId: Id | null;
}

export const NO_FILTER: SessionFilter = {
  subjectId: null,
  phaseId: null,
  protocolId: null,
  context: null,
  excluded: [],
};

/** Un valor de context com a text; una tria múltiple en dona un per opció. */
export const contextValues = (value: VariableValue | undefined): string[] =>
  value === null || value === undefined || value === ''
    ? []
    : Array.isArray(value)
      ? value
      : [String(value)];

/** De les sessions simultànies només compta la primera: si no, cada conducta hi seria dues vegades. */
export function withoutDuplicates(bundles: SessionBundle[]): SessionBundle[] {
  const seen = new Set<Id>();
  return bundles.filter(({ session }) => {
    if (session.simultaneousId === null) return true;
    if (seen.has(session.simultaneousId)) return false;
    seen.add(session.simultaneousId);
    return true;
  });
}

/** Protocols observats en el cas, del més al menys utilitzat, en la versió més recent. */
export function observedProtocols(bundles: SessionBundle[]): { protocol: Protocol; n: number }[] {
  const found = new Map<Id, { protocol: Protocol; n: number }>();
  for (const { session } of bundles) {
    const entry = found.get(session.protocol.id);
    if (!entry) found.set(session.protocol.id, { protocol: session.protocol, n: 1 });
    else {
      entry.n++;
      if (session.protocol.version > entry.protocol.version) entry.protocol = session.protocol;
    }
  }
  return [...found.values()].sort((a, b) => b.n - a.n);
}

export function buildDataset(
  theCase: Case,
  all: SessionBundle[],
  subjects: Subject[],
  phases: Phase[],
  filter: SessionFilter,
): Dataset {
  const finished = all
    .filter((b) => b.session.status !== 'running')
    .sort(
      (a, b) =>
        a.session.startedAt - b.session.startedAt || a.session.createdAt - b.session.createdAt,
    );
  const protocolId = filter.protocolId ?? observedProtocols(finished)[0]?.protocol.id;
  const { subjectId, phaseId, context, excluded } = filter;
  const bundles = withoutDuplicates(
    finished.filter(
      ({ session: s }) =>
        s.protocol.id === protocolId &&
        (subjectId === null || s.subjectIds.includes(subjectId)) &&
        (phaseId === null || s.phaseId === phaseId) &&
        (context === null ||
          contextValues(s.variables[context.variableId]).includes(context.value)) &&
        !excluded.includes(s.id),
    ),
  );
  const codes = new Map<Id, BehaviorCode>();
  for (const { session } of bundles) for (const c of session.protocol.codes) codes.set(c.id, c);
  return { case: theCase, bundles, subjects, phases, codes: [...codes.values()], subjectId };
}

// ---------- Mesures ----------

export type Metric =
  | 'ratePerMinute'
  | 'count'
  | 'percentTime'
  | 'totalMs'
  | 'meanMs'
  | 'latencyMs'
  | 'percentIntervals'
  | 'rating';

/** Mesures que tenen sentit, amb la recomanada primer. */
export function metricsFor(method: MethodId, code: Pick<BehaviorCode, 'kind'>): Metric[] {
  const mode = modeOf(method);
  if (mode === 'rating') return ['rating'];
  if (mode === 'interval' || mode === 'scan' || mode === 'count') return ['percentIntervals'];
  if (mode === 'episodes') return ['count', 'ratePerMinute'];
  return code.kind === 'state'
    ? ['percentTime', 'count', 'meanMs', 'totalMs', 'ratePerMinute', 'latencyMs']
    : ['ratePerMinute', 'count', 'latencyMs'];
}

export const methodOf = (data: Dataset): MethodId =>
  data.bundles.at(-1)?.session.protocol.method.id ?? 'mixed';

export const mainMetric = (data: Dataset, code: Pick<BehaviorCode, 'kind'>): Metric =>
  metricsFor(methodOf(data), code)[0] ?? 'count';

/** Totes les mesures d'un codi amb les sessions del conjunt ajuntades. */
export interface Description extends CodeSummary {
  sessions: number;
  sdMs: number | null;
  minMs: number | null;
  maxMs: number | null;
  /** Temps entre el final d'un episodi i l'inici del següent. */
  irtMeanMs: number | null;
  irtMedianMs: number | null;
  /** Mitjana del modificador numèric (intensitat), si el protocol en té. */
  intensity: number | null;
}

const numbers = (xs: (number | null)[]) => xs.filter((x): x is number => x !== null);

export function describe(
  data: Dataset,
  code: BehaviorCode,
  subjectId: Id | null = data.subjectId,
  bundles: SessionBundle[] = data.bundles,
): Description {
  const own = bundles.filter((b) => b.session.protocol.codes.some((c) => c.id === code.id));
  const summaries = own.map((b) => {
    const s = summarize(b, data.subjects, subjectId).find((x) => x.codeId === code.id);
    const valid = b.intervals.filter(
      (r) => !r.discarded && (subjectId === null || r.subjectId === subjectId),
    ).length;
    return { b, s, valid, exposure: exposureMs(b, data.subjects, subjectId) };
  });
  const total = (pick: (s: CodeSummary) => number | null) => {
    const values = numbers(summaries.map(({ s }) => (s ? pick(s) : null)));
    return values.length === 0 ? null : sum(values);
  };
  /** Mitjana ponderada: una sessió llarga pesa més que una de curta. */
  const weighted = (
    pick: (s: CodeSummary) => number | null,
    weight: (x: (typeof summaries)[number]) => number,
  ) => {
    const rows = summaries.flatMap((x) => {
      const value = x.s ? pick(x.s) : null;
      return value === null ? [] : [{ value, w: weight(x) }];
    });
    const w = sum(rows.map((r) => r.w));
    return w === 0 ? null : sum(rows.map((r) => r.value * r.w)) / w;
  };
  const mode = own[0] ? modeOf(own[0].session.protocol.method.id) : 'continuous';
  const continuous = mode === 'continuous' || mode === 'episodes';
  const episodes = continuous ? own.flatMap((b) => episodesOf(b, code, subjectId)) : [];
  const lengths = code.kind === 'state' ? episodes.flat().map((e) => e.end - e.start) : [];
  const gaps = episodes.flatMap((list) =>
    list.slice(1).map((e, i) => Math.max(0, e.start - (list[i]?.end ?? 0))),
  );
  const intensities = own.flatMap((b) => {
    const scales = b.session.protocol.modifiers.filter(
      (m) => m.values.length > 1 && m.values.every((v) => v !== '' && Number.isFinite(Number(v))),
    );
    return b.events
      .filter((e) => e.codeId === code.id && (subjectId === null || e.subjectId === subjectId))
      .flatMap((e) =>
        scales.flatMap((m) => (e.modifiers[m.id] ? [Number(e.modifiers[m.id])] : [])),
      );
  });
  return {
    codeId: code.id,
    sessions: own.length,
    count: total((s) => s.count),
    ratePerMinute: weighted(
      (s) => s.ratePerMinute,
      (x) => x.exposure,
    ),
    totalMs: total((s) => s.totalMs),
    percentTime: weighted(
      (s) => s.percentTime,
      (x) => x.exposure,
    ),
    meanMs: mean(lengths),
    medianMs: median(lengths),
    sdMs: sd(lengths),
    minMs: min(lengths),
    maxMs: max(lengths),
    latencyMs: mean(numbers(summaries.map(({ s }) => s?.latencyMs ?? null))),
    irtMeanMs: mean(gaps),
    irtMedianMs: median(gaps),
    percentIntervals: weighted(
      (s) => s.percentIntervals,
      (x) => x.valid,
    ),
    rating: weighted(
      (s) => s.rating,
      (x) => x.valid,
    ),
    intensity: mean(intensities),
  };
}

// ---------- Evolució ----------

export interface SeriesPoint {
  sessionId: Id;
  at: number;
  phaseId: Id | null;
  value: number;
}

/** Un valor per sessió; les sessions en què la mesura no es pot calcular no hi surten. */
export function series(data: Dataset, code: BehaviorCode, metric: Metric): SeriesPoint[] {
  return data.bundles.flatMap((b) => {
    const s = summarize(b, data.subjects, data.subjectId).find((x) => x.codeId === code.id);
    const value = s?.[metric] ?? null;
    return value === null
      ? []
      : [{ sessionId: b.session.id, at: b.session.startedAt, phaseId: b.session.phaseId, value }];
  });
}

export interface PhaseRun {
  phase: Phase | null;
  points: SeriesPoint[];
}

/** Trams seguits de sessions de la mateixa fase. */
export function phaseRuns(points: SeriesPoint[], phases: Phase[]): PhaseRun[] {
  const runs: PhaseRun[] = [];
  let current: Id | null | undefined;
  for (const p of points) {
    if (p.phaseId !== current || runs.length === 0) {
      current = p.phaseId;
      runs.push({ phase: phases.find((x) => x.id === p.phaseId) ?? null, points: [] });
    }
    runs.at(-1)?.points.push(p);
  }
  return runs;
}

/** Comparacions A→B seguides. Amb un disseny ABAB n'hi ha dues, i la retirada no s'hi compta. */
export function baselinePairs(runs: PhaseRun[]): [PhaseRun, PhaseRun][] {
  const letter = (r: PhaseRun) => (r.phase?.label ?? '').trim().charAt(0).toUpperCase();
  return runs.slice(1).flatMap((b, i) => {
    const a = runs[i];
    return a && letter(a) === 'A' && letter(b) !== 'A' && letter(b) !== '' ? [[a, b]] : [];
  });
}

// ---------- Context i franges horàries ----------

export interface HeatRow {
  id: string;
  values: (number | null)[];
}

/** Mesura principal de cada codi per a cada valor d'una variable de sessió o per a cada fase. */
export function byContext(
  data: Dataset,
  variableId: Id | 'phase',
): { columns: string[]; sessions: number[]; rows: HeatRow[] } {
  const valuesOf = (b: SessionBundle): string[] => {
    if (variableId !== 'phase') return contextValues(b.session.variables[variableId]);
    const label = data.phases.find((p) => p.id === b.session.phaseId)?.label;
    return label ? [label] : [];
  };
  const columns = [...new Set(data.bundles.flatMap(valuesOf))];
  const subsets = columns.map((v) => data.bundles.filter((b) => valuesOf(b).includes(v)));
  return {
    columns,
    sessions: subsets.map((s) => s.length),
    rows: data.codes.map((code) => ({
      id: code.id,
      values: subsets.map((s) => describe(data, code, data.subjectId, s)[mainMetric(data, code)]),
    })),
  };
}

export interface BandGrid {
  /** Dies, com a mitjanit local. */
  days: number[];
  /** Minut del dia en què comença cada franja. */
  bands: number[];
  /** cells[franja][dia]; null si en aquell moment no es va observar. */
  cells: ({ count: number; minutes: number } | null)[][];
}

const MINUTE = 60_000;
const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);
const minuteOfDay = (at: number) => {
  const d = new Date(at);
  return d.getHours() * 60 + d.getMinutes();
};

/** Quan es dona una conducta: franges horàries per dies. */
export function timeBands(data: Dataset, codeId: Id, bandMinutes = 30): BandGrid {
  const cells = new Map<string, { count: number; minutes: number }>();
  const days = new Set<number>();
  const bands = new Set<number>();
  const cell = (at: number) => {
    const day = midnight(at);
    const band = Math.floor(minuteOfDay(at) / bandMinutes) * bandMinutes;
    days.add(day);
    bands.add(band);
    const key = `${String(band)}:${String(day)}`;
    const found = cells.get(key) ?? { count: 0, minutes: 0 };
    cells.set(key, found);
    return found;
  };
  for (const { session, events, intervals } of data.bundles) {
    const end = session.endedAt ?? session.startedAt + session.effectiveMs;
    const paused = (at: number) =>
      session.pauses.some((p) => p.startedAt <= at && at < (p.endedAt ?? end));
    for (let at = session.startedAt; at < end; at += MINUTE) if (!paused(at)) cell(at).minutes++;
    const mine = (x: { subjectId: Id | null }) =>
      data.subjectId === null || x.subjectId === data.subjectId;
    for (const e of events) if (e.codeId === codeId && mine(e)) cell(e.at).count++;
    const timing = intervalTiming(session.protocol.method);
    if (timing)
      for (const r of intervals)
        if (!r.discarded && mine(r) && (r.codeIds.includes(codeId) || (r.counts[codeId] ?? 0) > 0))
          cell(Math.min(end - 1, session.startedAt + r.index * timing.cycleMs)).count++;
  }
  const sortedDays = [...days].sort((a, b) => a - b);
  const sortedBands = [...bands].sort((a, b) => a - b);
  return {
    days: sortedDays,
    bands: sortedBands,
    cells: sortedBands.map((b) =>
      sortedDays.map((d) => cells.get(`${String(b)}:${String(d)}`) ?? null),
    ),
  };
}

// ---------- Seqüències ----------

/** Una seqüència per sessió i subjecte; en intervals, els codis marcats per ordre d'interval. */
export function sequencesOf(data: Dataset): Step[][] {
  const index = new Map(data.codes.map((c, i) => [c.id, i]));
  return data.bundles.flatMap(({ session, events, intervals }) => {
    const bySubject = new Map<Id | null, Step[]>();
    const push = (subjectId: Id | null, codeId: Id | null, at: number) => {
      const code = codeId === null ? undefined : index.get(codeId);
      if (code === undefined || (data.subjectId !== null && subjectId !== data.subjectId)) return;
      const list = bySubject.get(subjectId) ?? [];
      list.push({ code, at });
      bySubject.set(subjectId, list);
    };
    const timing = intervalTiming(session.protocol.method);
    if (timing)
      for (const r of intervals) {
        // Amb diverses marques en un interval no se sap quina va ser primer.
        if (!r.discarded && r.codeIds.length === 1)
          push(r.subjectId, r.codeIds[0] ?? null, r.index * timing.cycleMs);
      }
    else for (const e of events) push(e.subjectId, e.codeId, e.startMs);
    return [...bySubject.values()].map((s) => s.sort((a, b) => a.at - b.at));
  });
}

// ---------- Grup ----------

export interface SharePoint {
  /** Minut de la sessió. */
  minute: number;
  percent: number;
}

/** Percentatge d'alumnes que fan alguna de les conductes triades, minut a minut. */
export function groupShare(data: Dataset, codeIds: Id[]): SharePoint[] {
  const minutes = new Map<number, number[]>();
  for (const { session, intervals } of data.bundles) {
    const { method } = session.protocol;
    const timing = intervalTiming(method);
    if (!timing) continue;
    const valid = intervals.filter((r) => !r.discarded);
    for (const index of new Set(valid.map((r) => r.index))) {
      const rows = valid.filter((r) => r.index === index);
      const value =
        method.id === 'plaCheck'
          ? (sum(codeIds.map((id) => rows[0]?.counts[id] ?? 0)) / method.params.studentsPresent) *
            100
          : (rows.filter((r) => r.codeIds.some((id) => codeIds.includes(id))).length /
              rows.length) *
            100;
      const minute = Math.floor((index * timing.cycleMs) / MINUTE);
      minutes.set(minute, [...(minutes.get(minute) ?? []), Math.min(100, value)]);
    }
  }
  return [...minutes]
    .sort(([a], [b]) => a - b)
    .map(([minute, values]) => ({ minute, percent: mean(values) ?? 0 }));
}

/** Quantes vegades surt A per cada vegada que surt B. */
export const ratioOf = (a: number | null, b: number | null): number | null =>
  a === null || b === null || b === 0 ? null : a / b;
