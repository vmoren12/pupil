import { newEntity } from './id';
import type {
  BehaviorCode,
  BehaviorEvent,
  Comment,
  Id,
  IntervalRecord,
  Method,
  MethodId,
  Protocol,
  Session,
  Subject,
} from './types';

export interface SessionBundle {
  session: Session;
  events: BehaviorEvent[];
  intervals: IntervalRecord[];
  comments: Comment[];
}

/** Un canvi es pot desfer sempre: n'hi ha prou amb escriure `before` al lloc de `after`. */
export type Change =
  | { kind: 'event'; before: BehaviorEvent | null; after: BehaviorEvent | null }
  | { kind: 'interval'; before: IntervalRecord | null; after: IntervalRecord | null }
  | { kind: 'comment'; before: Comment | null; after: Comment | null };

export const invert = (changes: Change[]): Change[] =>
  [...changes].reverse().map((c) => ({ ...c, before: c.after, after: c.before }) as Change);

/**
 * Canvis per desfer una acció sense perdre el que s'ha escrit després a la mateixa peça: en
 * reobrir un estat, per exemple, es conserva el comentari que s'hi havia afegit.
 */
export function undoChanges(bundle: SessionBundle, changes: Change[]): Change[] {
  return invert(changes).map((c) => {
    if (!c.before || !c.after) return c;
    const { id } = c.before;
    const rows = { event: bundle.events, interval: bundle.intervals, comment: bundle.comments };
    const current = (rows[c.kind] as { id: Id }[]).find((r) => r.id === id);
    if (!current) return c;
    const then = c.before as unknown as Record<string, unknown>;
    const reverted = Object.entries(c.after).filter(([key, value]) => then[key] !== value);
    return {
      ...c,
      before: current,
      after: { ...current, ...Object.fromEntries(reverted) },
    } as Change;
  });
}

export function applyChanges(bundle: SessionBundle, changes: Change[]): SessionBundle {
  const next = { ...bundle };
  const put = <T extends { id: Id }>(rows: T[], before: T | null, after: T | null): T[] => {
    if (!after) return rows.filter((r) => r.id !== before?.id);
    return rows.some((r) => r.id === after.id)
      ? rows.map((r) => (r.id === after.id ? after : r))
      : [...rows, after];
  };
  for (const c of changes) {
    if (c.kind === 'event') next.events = put(next.events, c.before, c.after);
    else if (c.kind === 'interval') next.intervals = put(next.intervals, c.before, c.after);
    else next.comments = put(next.comments, c.before, c.after);
  }
  return next;
}

// ---------- Rellotge ----------

/** Temps efectiu de la sessió, sense pauses, a l'hora absoluta `now`. */
export function effectiveAt(s: Session, now: number): number {
  const end = s.endedAt ?? now;
  const paused = s.pauses.reduce((sum, p) => sum + (p.endedAt ?? end) - p.startedAt, 0);
  return Math.max(0, end - s.startedAt - paused);
}

/** Hora absoluta que correspon a un moment de la sessió. */
export function absoluteAt(s: Session, ms: number): number {
  return s.pauses
    .filter((p) => p.atMs <= ms && p.endedAt !== null)
    .reduce((at, p) => at + (p.endedAt ?? 0) - p.startedAt, s.startedAt + ms);
}

export const isPaused = (s: Session) => s.pauses.at(-1)?.endedAt === null;

export function pause(s: Session, now: number): Session {
  if (isPaused(s)) return s;
  const gap = { atMs: effectiveAt(s, now), startedAt: now, endedAt: null };
  return { ...s, pauses: [...s.pauses, gap] };
}

export function resume(s: Session, now: number): Session {
  return {
    ...s,
    pauses: s.pauses.map((p) => (p.endedAt === null ? { ...p, endedAt: now } : p)),
  };
}

/** L'app s'ha tancat entre `lastSeen` i `now`: aquest temps no s'ha observat i compta com a pausa. */
export const recoverGap = (s: Session, lastSeen: number, now: number) =>
  isPaused(s) ? s : resume(pause(s, Math.max(lastSeen, s.startedAt)), now);

/** Continua una sessió ja tancada; el temps entremig també és una pausa. */
export function reopen(s: Session, now: number): Session {
  const closedAt = s.endedAt ?? now;
  const open: Session = { ...s, endedAt: null, status: 'running' };
  return resume(isPaused(open) ? open : pause(open, closedAt), now);
}

// ---------- Mètodes ----------

export type RecordingMode = 'continuous' | 'interval' | 'scan' | 'count' | 'episodes' | 'rating';

const MODES: Record<MethodId, RecordingMode> = {
  event: 'continuous',
  duration: 'continuous',
  mixed: 'continuous',
  focalRotation: 'continuous',
  partialInterval: 'interval',
  wholeInterval: 'interval',
  momentary: 'interval',
  comparison: 'interval',
  scan: 'scan',
  plaCheck: 'count',
  abc: 'episodes',
  abcNarrative: 'episodes',
  rating: 'rating',
};
export const modeOf = (method: MethodId) => MODES[method];

export interface IntervalTiming {
  observeMs: number;
  /** Observació més temps de registre. */
  cycleMs: number;
  count: number | null;
  /** Es marca quan l'interval ja ha acabat (momentani, total), no mentre passa (parcial). */
  markAfter: boolean;
}

export function intervalTiming(method: Method): IntervalTiming | null {
  switch (method.id) {
    case 'partialInterval':
    case 'wholeInterval':
    case 'momentary': {
      const { intervalSeconds, recordSeconds, intervalCount } = method.params;
      return {
        observeMs: intervalSeconds * 1000,
        cycleMs: (intervalSeconds + recordSeconds) * 1000,
        count: intervalCount,
        markAfter: method.id !== 'partialInterval',
      };
    }
    case 'comparison':
    case 'scan':
    case 'plaCheck': {
      const ms = method.params.intervalSeconds * 1000;
      return { observeMs: ms, cycleMs: ms, count: null, markAfter: true };
    }
    default:
      return null;
  }
}

/** Intervals amb l'observació acabada. */
export function completedIntervals(timing: IntervalTiming, ms: number): number {
  const done = Math.floor(ms / timing.cycleMs);
  const partial = ms % timing.cycleMs >= timing.observeMs ? 1 : 0;
  return Math.min(done + partial, timing.count ?? Infinity);
}

/** Interval que toca marcar ara mateix; -1 si encara no n'hi ha cap. */
export function markIndex(timing: IntervalTiming, ms: number): number {
  if (timing.markAfter) return completedIntervals(timing, ms) - 1;
  return Math.min(Math.floor(ms / timing.cycleMs), (timing.count ?? Infinity) - 1);
}

export const plannedMs = (method: Method): number | null => {
  const timing = intervalTiming(method);
  if (timing) return timing.count === null ? null : timing.count * timing.cycleMs;
  if (method.id === 'event' || method.id === 'duration' || method.id === 'mixed')
    return method.params.sessionMinutes === null ? null : method.params.sessionMinutes * 60_000;
  return null;
};

// ---------- Torns i ordre ----------

/** Generador pseudoaleatori de 0 a 1: la mateixa llavor dona sempre la mateixa sèrie. */
export function random(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ordre aleatori però reproduïble: amb la mateixa llavor surt sempre igual. */
export function shuffle<T>(items: T[], seed: string): T[] {
  const next = random(seed);
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}

/** Subjecte que toca observar, o null si el tria qui observa. */
export function scheduledSubject(
  session: Session,
  subjects: Subject[],
  ms: number,
): { subject: Subject; nextInMs: number } | null {
  const { method } = session.protocol;
  if (subjects.length === 0) return null;
  if (method.id === 'focalRotation') {
    const turnMs = method.params.turnMinutes * 60_000;
    const turn = Math.floor(ms / turnMs);
    const round = Math.floor(turn / subjects.length);
    const order =
      method.params.order === 'random'
        ? shuffle(subjects, `${session.id}-${String(round)}`)
        : subjects;
    const subject = order[turn % subjects.length];
    return subject ? { subject, nextInMs: turnMs - (ms % turnMs) } : null;
  }
  return null;
}

/** Alumne de comparació: un de cada N intervals; la resta, l'alumne focal. */
export function comparisonSubject(
  method: Method,
  subjects: Subject[],
  index: number,
): Subject | null {
  if (method.id !== 'comparison') return null;
  const focal = subjects.find((s) => s.role === 'focal') ?? subjects[0] ?? null;
  const others = subjects.filter((s) => s !== focal);
  const every = method.params.everyNIntervals;
  if (others.length === 0 || (index + 1) % every !== 0) return focal;
  return others[((index + 1) / every - 1) % others.length] ?? focal;
}

// ---------- Esdeveniments ----------

export function createEvent(
  session: Session,
  patch: Partial<BehaviorEvent> & { startMs: number },
): BehaviorEvent {
  return {
    ...newEntity(),
    sessionId: session.id,
    subjectId: null,
    codeId: null,
    endMs: null,
    at: absoluteAt(session, patch.startMs),
    modifiers: {},
    variables: {},
    antecedentId: null,
    consequenceId: null,
    comment: '',
    ...patch,
  };
}

export function createComment(
  sessionId: Id,
  atMs: number,
  text: string,
  targetId: Id | null = null,
): Comment {
  return { ...newEntity(), sessionId, targetId, atMs, text, tags: [] };
}

const kinds = (p: Protocol) => new Map(p.codes.map((c) => [c.id, c.kind]));

export const isOpen = (e: BehaviorEvent, p: Protocol) =>
  e.endMs === null && e.codeId !== null && kinds(p).get(e.codeId) === 'state';

const exclusiveGroup = (p: Protocol, code: BehaviorCode) =>
  p.groups.find((g) => g.id === code.groupId && g.exclusive);

/**
 * Toc sobre un codi en registre continu. Un codi puntual crea un esdeveniment; un estat s'obre o
 * es tanca. En un grup excloent, obrir-ne un tanca l'anterior; si també és exhaustiu, no es pot
 * quedar sense cap estat i tornar a tocar l'actiu no fa res.
 */
export function tapCode(
  { session, events }: SessionBundle,
  code: BehaviorCode,
  subjectId: Id | null,
  ms: number,
): Change[] {
  const { protocol } = session;
  const created = createEvent(session, { codeId: code.id, subjectId, startMs: ms });
  const open: Change = { kind: 'event', before: null, after: created };
  if (code.kind === 'point') return [open];

  const group = exclusiveGroup(protocol, code);
  const active = events.filter((e) => e.subjectId === subjectId && isOpen(e, protocol));
  const close = (e: BehaviorEvent): Change => ({
    kind: 'event',
    before: e,
    after: { ...e, endMs: Math.max(ms, e.startMs) },
  });
  const own = active.find((e) => e.codeId === code.id);
  if (own) return group?.exhaustive ? [] : [close(own)];
  const siblings = new Set(
    group ? protocol.codes.filter((c) => c.groupId === group.id).map((c) => c.id) : [],
  );
  return [...active.filter((e) => e.codeId && siblings.has(e.codeId)).map(close), open];
}

/** Tanca els estats oberts, de tothom o només d'un subjecte (en canviar de torn). */
export function closeOpenStates(
  { session, events }: SessionBundle,
  ms: number,
  subjectId?: Id | null,
): Change[] {
  return events
    .filter((e) => isOpen(e, session.protocol))
    .filter((e) => subjectId === undefined || e.subjectId === subjectId)
    .map((e) => ({ kind: 'event', before: e, after: { ...e, endMs: Math.max(ms, e.startMs) } }));
}

/** En la rotació focal, un estat obert s'acaba quan s'acaba el torn en què s'ha obert. */
export function closeFinishedTurns(
  { session, events }: SessionBundle,
  turnMs: number,
  ms: number,
): Change[] {
  const turn = (at: number) => Math.floor(at / turnMs);
  return events
    .filter((e) => isOpen(e, session.protocol) && turn(e.startMs) < turn(ms))
    .map((e) => ({
      kind: 'event',
      before: e,
      after: { ...e, endMs: (turn(e.startMs) + 1) * turnMs },
    }));
}

// ---------- Intervals ----------

export const findInterval = (
  records: IntervalRecord[],
  subjectId: Id | null,
  index: number,
): IntervalRecord | undefined =>
  records.find((r) => r.subjectId === subjectId && r.index === index);

/** Crea el registre de l'interval si no existia i hi aplica el canvi. */
export function editInterval(
  { session, intervals }: SessionBundle,
  subjectId: Id | null,
  index: number,
  patch: (record: IntervalRecord) => Partial<IntervalRecord>,
): Change {
  const before = findInterval(intervals, subjectId, index) ?? null;
  const base: IntervalRecord = before ?? {
    ...newEntity(),
    sessionId: session.id,
    subjectId,
    index,
    codeIds: [],
    counts: {},
    discarded: false,
  };
  return { kind: 'interval', before, after: { ...base, ...patch(base) } };
}

/** Marca o desmarca un codi. `single` només admet un codi per interval (escombrat). */
export function toggleInInterval(
  protocol: Protocol,
  code: BehaviorCode,
  single: boolean,
): (record: IntervalRecord) => Partial<IntervalRecord> {
  const group = exclusiveGroup(protocol, code);
  const rivals = new Set(
    protocol.codes
      .filter((c) => single || (group !== undefined && c.groupId === group.id))
      .map((c) => c.id),
  );
  return ({ codeIds }) => ({
    discarded: false,
    codeIds: codeIds.includes(code.id)
      ? codeIds.filter((id) => id !== code.id)
      : [...codeIds.filter((id) => !rivals.has(id)), code.id],
  });
}

/**
 * En tancar la sessió, un interval observat sense cap marca vol dir que la conducta no hi era.
 * En escombrat i mostreig de grup, o amb diversos subjectes, pot voler dir que no s'ha arribat a
 * mirar: es descarta, i no compta ni com a presència ni com a absència.
 */
export function fillIntervals(bundle: SessionBundle, ms: number): Change[] {
  const { session, intervals } = bundle;
  const { method } = session.protocol;
  const timing = intervalTiming(method);
  if (!timing) return [];
  const mode = modeOf(method.id);
  const who: (Id | null)[] = mode === 'count' ? [null] : session.subjectIds;
  const unsure = mode !== 'interval' || who.length > 1;
  const changes: Change[] = [];
  for (let index = 0; index < completedIntervals(timing, ms); index++) {
    for (const subjectId of who.length > 0 ? who : [null]) {
      if (method.id === 'comparison') break;
      if (!findInterval(intervals, subjectId, index))
        changes.push(editInterval(bundle, subjectId, index, () => ({ discarded: unsure })));
    }
  }
  return changes;
}

/** Com `fillIntervals`, per al mètode que reparteix els intervals entre focal i comparació. */
export function fillComparison(bundle: SessionBundle, subjects: Subject[], ms: number): Change[] {
  const { method } = bundle.session.protocol;
  const timing = intervalTiming(method);
  if (!timing || method.id !== 'comparison') return [];
  return Array.from({ length: completedIntervals(timing, ms) }, (_, index) => index)
    .map((index) => ({ index, id: comparisonSubject(method, subjects, index)?.id ?? null }))
    .filter(({ index, id }) => !findInterval(bundle.intervals, id, index))
    .map(({ index, id }) => editInterval(bundle, id, index, () => ({})));
}

// ---------- Sessions ----------

export function createSession(
  protocol: Protocol,
  patch: Pick<Session, 'caseId' | 'phaseId' | 'observer' | 'subjectIds' | 'variables'> &
    Partial<Session>,
  now: number,
): Session {
  return {
    ...newEntity(now),
    protocol: structuredClone(protocol),
    origin: 'live',
    startedAt: now,
    endedAt: null,
    effectiveMs: 0,
    pauses: [],
    status: 'running',
    simultaneousId: null,
    notes: '',
    ...patch,
  };
}

// ---------- Format del temps ----------

/** 65 000 ms dona «1:05»; a partir d'una hora, «1:00:05». */
export function formatClock(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return h > 0 ? `${String(h)}:${pad(m)}:${pad(total % 60)}` : `${String(m)}:${pad(total % 60)}`;
}

/** Accepta «75», «1:15», «1:02:03» i decimals; torna null si no s'entén. */
export function parseClock(text: string): number | null {
  const parts = text.trim().replace(',', '.').split(':');
  if (parts.length > 3 || parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return null;
  if (parts.slice(1).some((p) => Number(p) >= 60)) return null;
  return Math.round(parts.reduce((sum, p) => sum * 60 + Number(p), 0) * 1000);
}
