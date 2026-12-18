/** Estadística bàsica, sense cap dependència. Les fórmules són a docs/METODOLOGIA.md. */

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export const mean = (xs: number[]): number | null => (xs.length === 0 ? null : sum(xs) / xs.length);

export function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const hi = sorted[mid] ?? 0;
  return sorted.length % 2 === 1 ? hi : ((sorted[mid - 1] ?? 0) + hi) / 2;
}

/** Desviació estàndard mostral (n − 1). */
export function sd(xs: number[]): number | null {
  const m = mean(xs);
  if (m === null || xs.length < 2) return null;
  return Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1));
}

export const min = (xs: number[]): number | null =>
  xs.length === 0 ? null : xs.reduce((a, b) => Math.min(a, b));
export const max = (xs: number[]): number | null =>
  xs.length === 0 ? null : xs.reduce((a, b) => Math.max(a, b));

/** Funció de distribució normal estàndard (Abramowitz i Stegun 26.2.17; error < 7,5e-8). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const poly =
    t *
    (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const tail = (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * poly;
  return z >= 0 ? 1 - tail : tail;
}

export const twoSidedP = (z: number) => Math.min(1, 2 * (1 - normalCdf(Math.abs(z))));

/** Valors p ajustats per Benjamini-Hochberg, en el mateix ordre que l'entrada. */
export function benjaminiHochberg(ps: number[]): number[] {
  const order = ps.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p);
  const adjusted = new Array<number>(ps.length).fill(1);
  let running = 1;
  order.forEach(({ p, i }, k) => {
    running = Math.min(running, (p * ps.length) / (ps.length - k));
    adjusted[i] = running;
  });
  return adjusted;
}

export const bonferroni = (ps: number[]) => ps.map((p) => Math.min(1, p * ps.length));

/** Rangs amb empats amitjanats. */
function ranks(xs: number[]): number[] {
  return xs.map((x) => {
    const below = xs.filter((y) => y < x).length;
    const equal = xs.filter((y) => y === x).length;
    return below + (equal + 1) / 2;
  });
}

/** Correlació de Spearman; null si hi ha menys de tres parells o una variable no canvia. */
export function spearman(xs: number[], ys: number[]): number | null {
  if (xs.length !== ys.length || xs.length < 3) return null;
  const [a, b] = [ranks(xs), ranks(ys)];
  const [ma, mb] = [mean(a) ?? 0, mean(b) ?? 0];
  const cov = sum(a.map((x, i) => (x - ma) * ((b[i] ?? 0) - mb)));
  const va = sum(a.map((x) => (x - ma) ** 2));
  const vb = sum(b.map((y) => (y - mb) ** 2));
  return va === 0 || vb === 0 ? null : cov / Math.sqrt(va * vb);
}
