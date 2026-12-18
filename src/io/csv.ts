import { localMoment, type Cell } from './table';

/**
 * Un text que comença per =, +, - o @ s'executaria com a fórmula en obrir el fitxer: s'hi posa
 * un apòstrof al davant. Els números negatius no són text i queden igual.
 */
const safe = (text: string) => (/^[=+\-@\t\r]/.test(text) ? `'${text}` : text);

/** Decimals amb coma i separació amb punt i coma, que és el que espera l'Excel en català. */
function field(cell: Cell): string {
  if (cell === null) return '';
  if (typeof cell === 'number') return String(cell).replace('.', ',');
  const text = typeof cell === 'string' ? safe(cell) : localMoment(cell.at);
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** El BOM fa que l'Excel reconegui els accents. */
export const toCsv = (rows: Cell[][]) =>
  `\uFEFF${rows.map((r) => r.map(field).join(';')).join('\r\n')}\r\n`;

/** UTF-8 o UTF-16 segons el BOM; si el text no és UTF-8 vàlid, és la codificació del Windows. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** El separador que surt més vegades, fora de cometes, a la primera línia amb contingut. */
export function detectSeparator(text: string): string {
  const counts = new Map([';', ',', '\t', '|'].map((s) => [s, 0]));
  let quoted = false;
  let started = false;
  for (const c of text) {
    if (c === '"') quoted = !quoted;
    else if (!quoted && c === '\n' && started) break;
    else if (!quoted && counts.has(c)) counts.set(c, (counts.get(c) ?? 0) + 1);
    if (c.trim()) started = true;
  }
  const [best] = [...counts].sort((a, b) => b[1] - a[1]);
  return best && best[1] > 0 ? best[0] : ';';
}

export function parseCsv(text: string, separator = detectSeparator(text)): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    rows.push(row);
    row = [];
    cell = '';
  };
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text.charAt(i + 1) === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === separator) {
      row.push(cell);
      cell = '';
    } else if (c === '\n') endRow();
    else if (c !== '\r') cell += c;
  }
  if (cell !== '' || row.length > 0) endRow();
  return rows;
}
