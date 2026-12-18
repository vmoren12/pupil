import { decodeText, parseCsv } from './csv';
import type { TextTable } from './table';

export type ReadProblem = 'format' | 'empty' | 'tooBig' | 'locked';
export class ReadError extends Error {
  constructor(readonly problem: ReadProblem) {
    super(`Fitxer no llegible: ${problem}`);
  }
}

const MAX_BYTES = 20 * 1024 * 1024;
const MAX_ROWS = 100_000;

/** Tot sense espais sobrers; les files buides es conserven perquè els números de fila quadrin. */
const tidy = (rows: string[][]) => {
  const clean = rows.slice(0, MAX_ROWS).map((r) => r.map((c) => c.trim()));
  while (clean.at(-1)?.every((c) => c === '')) clean.pop();
  return clean;
};

const withoutExtension = (name: string) => name.replace(/\.[^.]+$/, '');

/** Llegeix .xlsx, .xls, .ods, .csv o .txt. El lector de fulls només es carrega si cal. */
export async function readTables(files: File[]): Promise<TextTable[]> {
  const tables: TextTable[] = [];
  for (const file of files) {
    if (file.size > MAX_BYTES) throw new ReadError('tooBig');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (/\.(csv|tsv|txt)$/i.test(file.name)) {
      tables.push({ name: withoutExtension(file.name), rows: tidy(parseCsv(decodeText(bytes))) });
      continue;
    }
    // Tots els formats de full que s'admeten són un ZIP o un document OLE antic.
    const [a, b] = bytes;
    if (!(a === 0x50 && b === 0x4b) && !(a === 0xd0 && b === 0xcf)) throw new ReadError('format');
    const { read, utils } = await import('xlsx');
    try {
      const book = read(bytes, { type: 'array', sheetRows: MAX_ROWS, dateNF: 'yyyy-mm-dd hh:mm' });
      for (const name of book.SheetNames) {
        const sheet = book.Sheets[name];
        if (!sheet) continue;
        const rows = utils.sheet_to_json<unknown[]>(sheet, {
          header: 1,
          raw: false,
          defval: '',
          blankrows: true,
          dateNF: 'yyyy-mm-dd hh:mm',
        });
        tables.push({ name, rows: tidy(rows.map((r) => r.map((c) => String(c ?? '')))) });
      }
    } catch (e) {
      throw new ReadError(/password|encrypt/i.test(String(e)) ? 'locked' : 'format');
    }
  }
  if (tables.every((x) => x.rows.length === 0)) throw new ReadError('empty');
  return tables;
}
