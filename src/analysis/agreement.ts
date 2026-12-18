import { intervalTiming, modeOf, type SessionBundle } from '../domain/session';
import type { BehaviorCode, Id } from '../domain/types';
import { mean, sum } from './stats';

/** Tots els índexs són percentatges de 0 a 100, menys kappa. Null vol dir que no es pot calcular. */
export interface CodeAgreement {
  codeId: Id;
  countA: number;
  countB: number;
  totalCount: number | null;
  meanCountPerInterval: number | null;
  exactCountPerInterval: number | null;
  intervalByInterval: number | null;
  scored: number | null;
  unscored: number | null;
  totalDuration: number | null;
  meanDurationPerOccurrence: number | null;
  /** Kappa de la presència de la conducta, interval per interval. */
  kappa: number | null;
}

export interface Confusion {
  /** Codis i, al final, `null`: l'altre observador no va registrar res. */
  labels: (Id | null)[];
  /** matrix[codi d'A][codi de B] */
  matrix: number[][];
  kappa: number | null;
  /** Parells amb el mateix codi, en % de tot el que ha registrat algun dels dos. */
  agreement: number | null;
}

export interface AgreementResult {
  perCode: CodeAgreement[];
  confusion: Confusion;
  intervals: number;
}

export interface AgreementOptions {
  toleranceMs: number;
  /** Mida dels intervals en què es divideix un registre continu. */
  binMs: number;
  /** Temps que cal sumar a la sessió B perquè coincideixi amb A. */
  offsetMs: number;
}

export const CRITERIA = { percent: 80, kappa: 0.6 };

/** El més petit entre el més gran, en %. Dos zeros són un acord complet. */
const ratio = (a: number, b: number) => (a === b ? 100 : (Math.min(a, b) / Math.max(a, b)) * 100);

export function kappa(matrix: number[][]): number | null {
  const n = sum(matrix.map(sum));
  if (n === 0) return null;
  const observed = sum(matrix.map((r, i) => r[i] ?? 0)) / n;
  const chance = sum(matrix.map((r, i) => sum(r) * sum(matrix.map((q) => q[i] ?? 0)))) / (n * n);
  return chance >= 1 ? null : (observed - chance) / (1 - chance);
}

interface Occurrence {
  code: Id;
  subject: Id | null;
  start: number;
  end: number;
}

const occurrences = ({ session, events }: SessionBundle, offset: number): Occurrence[] =>
  events
    .filter((e) => e.codeId !== null)
    .map((e) => ({
      code: e.codeId as Id,
      subject: e.subjectId,
      start: e.startMs + offset,
      end: (e.endMs ?? e.startMs) + offset,
    }))
    .filter((e) => e.start >= 0 && e.start <= session.effectiveMs + Math.max(0, offset))
    .sort((a, b) => a.start - b.start);

/**
 * Aparella els registres dels dos observadors que cauen dins de la tolerància: primer els del
 * mateix codi, començant pels més propers; després, els que queden encara que el codi sigui un
 * altre, que són els desacords de la matriu de confusió.
 */
export function pairEvents(
  a: Occurrence[],
  b: Occurrence[],
  toleranceMs: number,
): [Occurrence | null, Occurrence | null][] {
  const freeA = new Set(a);
  const freeB = new Set(b);
  const pairs: [Occurrence | null, Occurrence | null][] = [];
  for (const same of [true, false]) {
    const candidates: { x: Occurrence; y: Occurrence; gap: number }[] = [];
    const rest = [...freeB].sort((p, q) => p.start - q.start);
    let from = 0;
    for (const x of [...freeA].sort((p, q) => p.start - q.start)) {
      while ((rest[from]?.start ?? Infinity) < x.start - toleranceMs) from++;
      for (let i = from; i < rest.length; i++) {
        const y = rest[i] as Occurrence;
        if (y.start > x.start + toleranceMs) break;
        if (x.subject === y.subject && (x.code === y.code) === same)
          candidates.push({ x, y, gap: Math.abs(x.start - y.start) });
      }
    }
    for (const { x, y } of candidates.sort((p, q) => p.gap - q.gap))
      if (freeA.has(x) && freeB.has(y)) {
        freeA.delete(x);
        freeB.delete(y);
        pairs.push([x, y]);
      }
  }
  for (const x of freeA) pairs.push([x, null]);
  for (const y of freeB) pairs.push([null, y]);
  return pairs;
}

function confusionOf(pairs: [Id | null, Id | null][], codes: BehaviorCode[]): Confusion {
  const labels: (Id | null)[] = [...codes.map((c) => c.id), null];
  const matrix = labels.map((x) =>
    labels.map((y) => pairs.filter(([a, b]) => a === x && b === y).length),
  );
  const total = pairs.length;
  return {
    labels,
    matrix,
    kappa: kappa(matrix),
    agreement: total === 0 ? null : (pairs.filter(([a, b]) => a === b).length / total) * 100,
  };
}

/** Els sis índexs d'intervals a partir del recompte de cada observador a cada interval. */
function byInterval(a: number[], b: number[]) {
  const n = a.length;
  if (n === 0)
    return {
      meanCountPerInterval: null,
      exactCountPerInterval: null,
      intervalByInterval: null,
      scored: null,
      unscored: null,
      kappa: null,
    };
  let [both, neither, onlyA, onlyB, exact] = [0, 0, 0, 0, 0];
  const ratios: number[] = [];
  a.forEach((x, i) => {
    const y = b[i] ?? 0;
    ratios.push(ratio(x, y));
    if (x === y) exact++;
    if (x > 0 && y > 0) both++;
    else if (x > 0) onlyA++;
    else if (y > 0) onlyB++;
    else neither++;
  });
  const share = (part: number, whole: number) => (whole === 0 ? null : (part / whole) * 100);
  return {
    meanCountPerInterval: mean(ratios),
    exactCountPerInterval: share(exact, n),
    intervalByInterval: share(both + neither, n),
    scored: share(both, both + onlyA + onlyB),
    unscored: share(neither, neither + onlyA + onlyB),
    kappa: kappa([
      [both, onlyA],
      [onlyB, neither],
    ]),
  };
}

export function compareObservers(
  a: SessionBundle,
  b: SessionBundle,
  { toleranceMs, binMs, offsetMs }: AgreementOptions,
): AgreementResult {
  const { protocol } = a.session;
  const { codes } = protocol;

  if (intervalTiming(protocol.method) || modeOf(protocol.method.id) === 'rating') {
    const key = (r: { subjectId: Id | null; index: number }) =>
      `${r.subjectId ?? ''}:${String(r.index)}`;
    const other = new Map(b.intervals.filter((r) => !r.discarded).map((r) => [key(r), r]));
    // Només es comparen els intervals que tots dos han observat.
    const pairs = a.intervals.flatMap((x) => {
      const y = x.discarded ? undefined : other.get(key(x));
      return y ? [[x, y] as const] : [];
    });
    const value = (r: (typeof a.intervals)[number], id: Id) =>
      r.counts[id] ?? (r.codeIds.includes(id) ? 1 : 0);
    const marks: [Id | null, Id | null][] = [];
    for (const [x, y] of pairs) {
      const [mine, yours] = [new Set(x.codeIds), new Set(y.codeIds)];
      const [onlyX, onlyY] = [
        [...mine].filter((c) => !yours.has(c)),
        [...yours].filter((c) => !mine.has(c)),
      ];
      for (const c of mine) if (yours.has(c)) marks.push([c, c]);
      for (let i = 0; i < Math.max(onlyX.length, onlyY.length); i++)
        marks.push([onlyX[i] ?? null, onlyY[i] ?? null]);
    }
    return {
      intervals: pairs.length,
      confusion: confusionOf(marks, codes),
      perCode: codes.map((code) => {
        const va = pairs.map(([x]) => value(x, code.id));
        const vb = pairs.map(([, y]) => value(y, code.id));
        const [countA, countB] = [sum(va), sum(vb)];
        return {
          codeId: code.id,
          countA,
          countB,
          totalCount: pairs.length === 0 ? null : ratio(countA, countB),
          totalDuration: null,
          meanDurationPerOccurrence: null,
          ...byInterval(va, vb),
        };
      }),
    };
  }

  const [ea, eb] = [occurrences(a, 0), occurrences(b, offsetMs)];
  const length = Math.min(a.session.effectiveMs, b.session.effectiveMs + offsetMs);
  const bins = Math.max(0, Math.ceil(length / binMs));
  const pairs = pairEvents(ea, eb, toleranceMs);
  return {
    intervals: bins,
    confusion: confusionOf(
      pairs.map(([x, y]) => [x?.code ?? null, y?.code ?? null]),
      codes,
    ),
    perCode: codes.map((code) => {
      const [oa, ob] = [ea.filter((e) => e.code === code.id), eb.filter((e) => e.code === code.id)];
      const state = code.kind === 'state';
      const count = (list: Occurrence[]) =>
        Array.from({ length: bins }, (_, i) => {
          const [from, to] = [i * binMs, (i + 1) * binMs];
          // Un estat compta a tots els intervals que ocupa; un codi puntual, on comença.
          return list.filter((e) =>
            state
              ? e.start < to && Math.max(e.end, e.start + 1) > from
              : e.start >= from && e.start < to,
          ).length;
        });
      const lengths = (list: Occurrence[]) => list.map((e) => e.end - e.start);
      const [la, lb] = [lengths(oa), lengths(ob)];
      const matched = pairs.flatMap(([x, y]) =>
        x && y && x.code === code.id && y.code === code.id
          ? [ratio(x.end - x.start, y.end - y.start)]
          : [],
      );
      return {
        codeId: code.id,
        countA: oa.length,
        countB: ob.length,
        totalCount: ratio(oa.length, ob.length),
        totalDuration: state && la.length + lb.length > 0 ? ratio(sum(la), sum(lb)) : null,
        meanDurationPerOccurrence: state ? mean(matched) : null,
        ...byInterval(count(oa), count(ob)),
      };
    }),
  };
}

/** Criteri clàssic: 80 % d'acord i kappa de 0,60. Sense kappa, només compta el percentatge. */
export function meetsCriteria(c: CodeAgreement): boolean | null {
  const percent = c.intervalByInterval ?? c.totalCount;
  if (percent === null || c.countA + c.countB === 0) return null;
  return percent >= CRITERIA.percent && (c.kappa === null || c.kappa >= CRITERIA.kappa);
}

/** Sessions del mateix cas i protocol que coincideixen en el temps. */
export function overlapping(a: SessionBundle, all: SessionBundle[]): SessionBundle[] {
  const end = (s: SessionBundle) => s.session.endedAt ?? s.session.startedAt;
  return all.filter(
    (b) =>
      b.session.id !== a.session.id &&
      b.session.protocol.id === a.session.protocol.id &&
      b.session.startedAt < end(a) &&
      end(b) > a.session.startedAt,
  );
}
