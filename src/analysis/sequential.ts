import { benjaminiHochberg, bonferroni, sum, twoSidedP } from './stats';

/** Un element d'una seqüència: índex del codi i moment d'inici. */
export interface Step {
  code: number;
  at: number;
}

export interface SequenceOptions {
  lag: number;
  /** Descarta les transicions entre una conducta i ella mateixa. */
  excludeSelf: boolean;
  /** Només compta parells separats per aquest temps com a màxim. */
  maxGapMs: number | null;
  correction: 'bh' | 'bonferroni';
}

export interface Cell {
  observed: number;
  expected: number;
  /** Probabilitat de la segona conducta un cop s'ha donat la primera. */
  probability: number | null;
  /** Residu ajustat (z); null en una cel·la que no pot existir o sense variància. */
  z: number | null;
  p: number | null;
  q: number | null;
}

export interface SequenceTable {
  size: number;
  total: number;
  /** cells[primera][segona] */
  cells: Cell[][];
  rows: number[];
  columns: number[];
  /** Cel·les possibles amb una freqüència esperada inferior a 5. */
  sparse: number;
}

export function countTransitions(
  sequences: Step[][],
  size: number,
  { lag, excludeSelf, maxGapMs }: Omit<SequenceOptions, 'correction'>,
): number[][] {
  const counts = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  for (const sequence of sequences)
    for (let i = 0; i + lag < sequence.length; i++) {
      const from = sequence[i] as Step;
      const to = sequence[i + lag] as Step;
      if (excludeSelf && from.code === to.code) continue;
      if (maxGapMs !== null && to.at - from.at > maxGapMs) continue;
      const row = counts[from.code] as number[];
      row[to.code] = (row[to.code] ?? 0) + 1;
    }
  return counts;
}

/**
 * Freqüències esperades si la segona conducta no depengués de la primera. Amb zeros estructurals
 * (la diagonal, quan s'exclouen les repeticions) es busquen per ajust proporcional iteratiu.
 */
export function expectedCounts(observed: number[][], structuralDiagonal: boolean): number[][] {
  const rows = observed.map(sum);
  const columns = observed.map((_, j) => sum(observed.map((r) => r[j] ?? 0)));
  const total = sum(rows);
  if (total === 0) return observed.map((r) => r.map(() => 0));
  if (!structuralDiagonal) return rows.map((r) => columns.map((c) => (r * c) / total));
  let e: number[][] = observed.map((r, i) => r.map((_, j) => (i === j ? 0 : 1)));
  for (let round = 0; round < 500; round++) {
    let change = 0;
    e = e.map((r, i) => {
      const factor = sum(r) === 0 ? 0 : (rows[i] ?? 0) / sum(r);
      return r.map((x) => x * factor);
    });
    const totals = columns.map((_, j) => sum(e.map((r) => r[j] ?? 0)));
    e = e.map((r) =>
      r.map((x, j) => {
        const factor = totals[j] ? (columns[j] ?? 0) / totals[j] : 0;
        change = Math.max(change, Math.abs(x * factor - x));
        return x * factor;
      }),
    );
    if (change < 1e-9) break;
  }
  return e;
}

/** Inversa per Gauss-Jordan; les files dependents queden a zero (inversa generalitzada). */
function inverse(matrix: number[][]): number[][] {
  const n = matrix.length;
  const a = matrix.map((r, i) => [...r, ...r.map((_, j) => (i === j ? 1 : 0))]);
  const used: boolean[] = new Array<boolean>(n).fill(false);
  for (let k = 0; k < n; k++) {
    const row = a[k] as number[];
    const pivot = row[k] ?? 0;
    if (pivot <= (matrix[k]?.[k] ?? 0) * 1e-9) continue;
    used[k] = true;
    for (let j = 0; j < 2 * n; j++) row[j] = (row[j] ?? 0) / pivot;
    a.forEach((other, i) => {
      const factor = other[k] ?? 0;
      if (i !== k && factor !== 0)
        for (let j = 0; j < 2 * n; j++) other[j] = (other[j] ?? 0) - factor * (row[j] ?? 0);
    });
  }
  return a.map((r, i) => r.slice(n).map((x, j) => (used[i] && used[j] ? x : 0)));
}

/**
 * Residus ajustats de Haberman. Sense zeros estructurals donen exactament
 * (x − e) / √(e (1 − xi+/N) (1 − x+j/N)); amb zeros, la variància es corregeix amb el palanquejament
 * del model de quasi-independència, perquè la fórmula simple ja no és certa.
 */
export function adjustedResiduals(observed: number[][], expected: number[][]): (number | null)[][] {
  const k = observed.length;
  const size = 2 * k;
  const information = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const add = (i: number, j: number, x: number) => {
    const row = information[i] as number[];
    row[j] = (row[j] ?? 0) + x;
  };
  expected.forEach((r, i) => {
    r.forEach((e, j) => {
      add(i, i, e);
      add(k + j, k + j, e);
      add(i, k + j, e);
      add(k + j, i, e);
    });
  });
  const cov = inverse(information);
  const at = (i: number, j: number) => cov[i]?.[j] ?? 0;
  return expected.map((r, i) =>
    r.map((e, j) => {
      if (e <= 0) return null;
      const leverage = e * (at(i, i) + at(k + j, k + j) + 2 * at(i, k + j));
      const variance = e * (1 - leverage);
      return variance < 1e-9 ? null : ((observed[i]?.[j] ?? 0) - e) / Math.sqrt(variance);
    }),
  );
}

/** Q de Yule de la taula 2 × 2 de la cel·la: de −1 a 1; null si no es pot calcular. */
export function yuleQ(observed: number[][], i: number, j: number): number | null {
  const a = observed[i]?.[j] ?? 0;
  const b = sum(observed[i] ?? []) - a;
  const c = sum(observed.map((r) => r[j] ?? 0)) - a;
  const d = sum(observed.map(sum)) - a - b - c;
  const bottom = a * d + b * c;
  return bottom === 0 ? null : (a * d - b * c) / bottom;
}

export function analyzeSequences(
  sequences: Step[][],
  size: number,
  options: SequenceOptions,
): SequenceTable {
  const observed = countTransitions(sequences, size, options);
  const expected = expectedCounts(observed, options.excludeSelf);
  const residuals = adjustedResiduals(observed, expected);
  const rows = observed.map(sum);
  const cells = observed.map((r, i) =>
    r.map((x, j): Cell => {
      const z = residuals[i]?.[j] ?? null;
      return {
        observed: x,
        expected: expected[i]?.[j] ?? 0,
        probability: rows[i] ? x / rows[i] : null,
        z,
        p: z === null ? null : twoSidedP(z),
        q: yuleQ(observed, i, j),
      };
    }),
  );
  const tested = cells.flat().filter((c) => c.p !== null);
  const adjust = options.correction === 'bh' ? benjaminiHochberg : bonferroni;
  adjust(tested.map((c) => c.p ?? 1)).forEach((p, i) => {
    const cell = tested[i];
    if (cell) cell.p = p;
  });
  return {
    size,
    total: sum(rows),
    cells,
    rows,
    columns: observed.map((_, j) => sum(observed.map((r) => r[j] ?? 0))),
    sparse: tested.filter((c) => c.expected < 5).length,
  };
}

/** Proporció de passos en cada conducta a llarg termini, si les transicions no canviessin. */
export function stationary(table: SequenceTable): number[] {
  const n = table.size;
  if (table.total === 0) return new Array<number>(n).fill(0);
  const fallback = table.columns.map((c) => c / table.total);
  const transition = table.cells.map((r, i) =>
    table.rows[i] ? r.map((c) => c.probability ?? 0) : fallback,
  );
  let state = fallback;
  for (let round = 0; round < 2000; round++) {
    const moved = state.map((_, j) => sum(state.map((x, i) => x * (transition[i]?.[j] ?? 0))));
    // La mitjana amb l'estat anterior fa convergir també les cadenes que alternen.
    const next = moved.map((x, i) => (x + (state[i] ?? 0)) / 2);
    const change = Math.max(...next.map((x, i) => Math.abs(x - (state[i] ?? 0))));
    state = next;
    if (change < 1e-10) break;
  }
  return state;
}

export interface Chain {
  codes: number[];
  count: number;
}

/** Cadenes de tres conductes seguides més freqüents. */
export function frequentChains(sequences: Step[][], excludeSelf: boolean, top = 8): Chain[] {
  const found = new Map<string, Chain>();
  for (const sequence of sequences) {
    const steps = excludeSelf
      ? sequence.filter((s, i) => i === 0 || s.code !== sequence[i - 1]?.code)
      : sequence;
    for (let i = 0; i + 2 < steps.length; i++) {
      const codes = steps.slice(i, i + 3).map((s) => s.code);
      const key = codes.join('-');
      const chain = found.get(key) ?? { codes, count: 0 };
      chain.count++;
      found.set(key, chain);
    }
  }
  return [...found.values()]
    .filter((c) => c.count > 1)
    .sort((a, b) => b.count - a.count)
    .slice(0, top);
}
