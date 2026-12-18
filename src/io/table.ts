/** Cel·la d'un full: text, número o moment (ms Unix). */
export type Cell = string | number | { at: number } | null;

export interface Sheet {
  name: string;
  /** La primera fila és la capçalera. */
  rows: Cell[][];
  /** Amplades en caràcters. */
  widths?: number[];
  /** Llistes desplegables, per columna. */
  lists?: { column: number; values: string[] }[];
}

/** Taula llegida d'un fitxer: tot és text, tal com es veia al full. */
export interface TextTable {
  name: string;
  rows: string[][];
}

/** Per comparar noms i capçaleres: sense accents, majúscules, signes ni espais sobrers. */
export const key = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const pad = (n: number) => String(n).padStart(2, '0');

/** Moment local que entenen Excel, R i la resta: «2026-12-02 11:01:00». */
export function localMoment(at: number): string {
  const d = new Date(at);
  return (
    `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  );
}
