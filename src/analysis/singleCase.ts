import { max, mean, median, min } from './stats';

/**
 * Índexs per a dissenys de cas únic. `ys` són els valors d'una fase, una dada per sessió i per
 * ordre de data; les x són 0, 1, 2… Les fonts de cada índex són a docs/METODOLOGIA.md.
 */
export type Direction = 'decrease' | 'increase';

export interface Line {
  slope: number;
  intercept: number;
}

/** Pendent de Theil-Sen: mediana dels pendents de tots els parells de punts. */
export function theilSen(ys: number[]): Line | null {
  if (ys.length < 2) return null;
  const slopes: number[] = [];
  ys.forEach((a, i) => {
    ys.slice(i + 1).forEach((b, k) => slopes.push((b - a) / (k + 1)));
  });
  const slope = median(slopes) ?? 0;
  return { slope, intercept: median(ys.map((y, x) => y - slope * x)) ?? 0 };
}

/** Línia que parteix la fase en dues meitats i passa per les medianes de cadascuna. */
export function splitMiddle(ys: number[]): Line | null {
  if (ys.length < 4) return null;
  const half = Math.floor(ys.length / 2);
  const offset = ys.length - half;
  const middle = (half - 1) / 2;
  const first = median(ys.slice(0, half)) ?? 0;
  const second = median(ys.slice(offset)) ?? 0;
  const slope = (second - first) / offset;
  const line = { slope, intercept: first - slope * middle };
  // S'ajusta l'alçada perquè quedi el mateix nombre de punts a sobre i a sota.
  return {
    slope,
    intercept: line.intercept + (median(ys.map((y, x) => y - slope * x - line.intercept)) ?? 0),
  };
}

/** Tant per cent de punts dins del ±25 % de la mediana; es considera estable a partir del 80 %. */
export function stability(ys: number[], envelope = 0.25): number | null {
  const m = median(ys);
  if (m === null) return null;
  const width = Math.abs(m) * envelope;
  return (ys.filter((y) => Math.abs(y - m) <= width + 1e-12).length / ys.length) * 100;
}
export const STABLE = 80;

/** S de Kendall: parells que pugen menys parells que baixen. */
function kendallS(ys: number[]): number {
  let s = 0;
  ys.forEach((a, i) => {
    ys.slice(i + 1).forEach((b) => (s += Math.sign(b - a)));
  });
  return s;
}

export interface PhaseStats {
  n: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  trend: Line | null;
  splitMiddle: Line | null;
  stability: number;
}

export function phaseStats(ys: number[]): PhaseStats | null {
  const m = mean(ys);
  if (m === null) return null;
  return {
    n: ys.length,
    mean: m,
    median: median(ys) ?? 0,
    min: min(ys) ?? 0,
    max: max(ys) ?? 0,
    trend: theilSen(ys),
    splitMiddle: splitMiddle(ys),
    stability: stability(ys) ?? 0,
  };
}

export interface Comparison {
  /** Punts de B que superen el millor punt d'A, en %. */
  pnd: number;
  /** Punts de B que superen la mediana d'A, en %. */
  pem: number;
  /** Probabilitat que un punt de B sigui millor que un d'A (0 a 1), amb interval al 90 %. */
  nap: number;
  napLow: number;
  napHigh: number;
  /** Tau sense solapament, amb la tendència de la línia base descomptada. */
  tauU: number;
  /** Mitjana dels tres primers punts de B menys la dels tres últims d'A. */
  immediacy: number;
  medianChange: number;
}

const Z90 = 1.6448536269514722;

/** Interval de Newcombe (2006, mètode 5) per a la probabilitat de superioritat. */
export function napInterval(nap: number, m: number, n: number, z = Z90): [number, number] {
  const half = (m + n) / 2 - 1;
  const variance = (a: number) =>
    (a * (1 - a) * (1 + (half * (1 - a)) / (2 - a) + (half * a) / (1 + a))) / (m * n);
  const bound = (sign: 1 | -1) => {
    let [near, far] = [nap, sign === 1 ? 1 : 0];
    for (let i = 0; i < 60; i++) {
      const mid = (near + far) / 2;
      if (Math.abs(mid - nap) <= z * Math.sqrt(variance(mid))) near = mid;
      else far = mid;
    }
    return (near + far) / 2;
  };
  return [bound(-1), bound(1)];
}

/** Compara la línia base (A) amb la intervenció (B). Un valor alt sempre vol dir millora. */
export function comparePhases(a: number[], b: number[], direction: Direction): Comparison | null {
  if (a.length === 0 || b.length === 0) return null;
  const sign = direction === 'increase' ? 1 : -1;
  const [ua, ub] = [a.map((y) => y * sign), b.map((y) => y * sign)];
  const best = max(ua) ?? 0;
  const middle = median(ua) ?? 0;
  const share = (test: (y: number) => boolean) => (ub.filter(test).length / ub.length) * 100;
  let wins = 0;
  let s = 0;
  for (const x of ua)
    for (const y of ub) {
      wins += y > x ? 1 : y === x ? 0.5 : 0;
      s += Math.sign(y - x);
    }
  const pairs = a.length * b.length;
  const nap = wins / pairs;
  const [napLow, napHigh] = napInterval(nap, a.length, b.length);
  return {
    pnd: share((y) => y > best),
    pem: share((y) => y > middle),
    nap,
    napLow,
    napHigh,
    tauU: (s - kendallS(ua)) / pairs,
    immediacy: (mean(b.slice(0, 3)) ?? 0) - (mean(a.slice(-3)) ?? 0),
    medianChange: (median(b) ?? 0) - (median(a) ?? 0),
  };
}

export type Size = 'small' | 'medium' | 'large';
/** Orientació de Parker i Vannest (2009). */
export const napSize = (nap: number): Size =>
  nap >= 0.93 ? 'large' : nap >= 0.66 ? 'medium' : 'small';

export type DesignWarning = 'fewPoints' | 'unstableBaseline' | 'improvingBaseline';

export function designWarnings(a: number[], b: number[], direction: Direction): DesignWarning[] {
  const warnings: DesignWarning[] = [];
  if (a.length < 3 || b.length < 3) warnings.push('fewPoints');
  if (a.length >= 3) {
    if ((stability(a) ?? 0) < STABLE) warnings.push('unstableBaseline');
    const tau = kendallS(a) / ((a.length * (a.length - 1)) / 2);
    if (tau * (direction === 'increase' ? 1 : -1) >= 0.5) warnings.push('improvingBaseline');
  }
  return warnings;
}
