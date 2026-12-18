import { strToU8, zipSync } from 'fflate';
import { t } from '../i18n';
import type { Cell, Sheet } from './table';

/** Files preparades amb la llista desplegable perquè s'hi pugui escriure. */
const LIST_ROWS = 500;
const MAX_WIDTH = 60;

const escape = (text: string) =>
  text
    // Caràcters que l'XML no admet: farien que l'Excel digués que el fitxer està malmès.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** 0 dona A, 26 dona AA. */
export function columnName(index: number): string {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

/** Dia de l'Excel, en hora local. */
const serial = (at: number) =>
  (at - new Date(at).getTimezoneOffset() * 60_000) / 86_400_000 + 25_569;

const STYLE = { text: 1, header: 2, moment: 3 };

function cellXml(cell: Cell, ref: string, header: boolean): string {
  if (cell === null || cell === '') return '';
  if (typeof cell === 'number')
    return Number.isFinite(cell) ? `<c r="${ref}"><v>${String(cell)}</v></c>` : '';
  if (typeof cell === 'object')
    return `<c r="${ref}" s="${String(STYLE.moment)}"><v>${String(serial(cell.at))}</v></c>`;
  const style = header ? STYLE.header : STYLE.text;
  // L'Excel no admet més de 32 767 caràcters en una cel·la.
  const text = escape(cell.slice(0, 32_000));
  return `<c r="${ref}" s="${String(style)}" t="inlineStr"><is><t xml:space="preserve">${text}</t></is></c>`;
}

function sheetXml(sheet: Sheet, listRefs: (string | null)[]): string {
  const columns = Math.max(...sheet.rows.map((r) => r.length), 1);
  const width = (j: number) => {
    const given = sheet.widths?.[j];
    if (given) return given;
    const longest = Math.max(
      ...sheet.rows
        .slice(0, 200)
        .map((r) => (typeof r[j] === 'string' ? r[j].length : typeof r[j] === 'object' ? 16 : 8)),
    );
    return Math.min(MAX_WIDTH, Math.max(9, longest + 2));
  };
  const cols = Array.from(
    { length: columns },
    (_, j) =>
      `<col min="${String(j + 1)}" max="${String(j + 1)}" width="${String(width(j))}" customWidth="1"/>`,
  ).join('');
  const rows = sheet.rows
    .map((row, i) => {
      const cells = row.map((c, j) => cellXml(c, `${columnName(j)}${String(i + 1)}`, i === 0));
      return `<row r="${String(i + 1)}">${cells.join('')}</row>`;
    })
    .join('');
  const lists = (sheet.lists ?? []).flatMap(({ column }, i) => {
    const ref = listRefs[i];
    if (!ref) return [];
    const name = columnName(column);
    return [
      `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${name}2:${name}${String(LIST_ROWS)}"><formula1>${ref}</formula1></dataValidation>`,
    ];
  });
  const validations = lists.length
    ? `<dataValidations count="${String(lists.length)}">${lists.join('')}</dataValidations>`
    : '';
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    `<cols>${cols}</cols><sheetData>${rows}</sheetData>${validations}</worksheet>`
  );
}

const STYLES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd\\ hh:mm"/></numFmts>' +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FF0F6A55"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf></cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

/** Com a màxim 31 caràcters, sense els signes que l'Excel prohibeix i sense repetir. */
function sheetNames(sheets: Sheet[]): string[] {
  const used = new Set<string>();
  return sheets.map(({ name }) => {
    const base =
      name
        .replace(/[[\]:*?/\\']/g, ' ')
        .trim()
        .slice(0, 31) || 'Full';
    let candidate = base;
    for (let n = 2; used.has(candidate.toLowerCase()); n++)
      candidate = `${base.slice(0, 27)} ${String(n)}`;
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

/** Llibre de l'Excel. Les llistes desplegables surten d'un full auxiliar amagat. */
export function writeXlsx(given: Sheet[]): Uint8Array<ArrayBuffer> {
  const lists = given.flatMap((s) => (s.lists ?? []).map((l) => l.values));
  const helper: Sheet = {
    name: t('io.sheet.lists'),
    rows: Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) =>
      lists.map((l) => l[i] ?? null),
    ),
  };
  const sheets = lists.length > 0 ? [...given, helper] : given;
  const names = sheetNames(sheets);
  let at = 0;
  const refs = given.map((s) =>
    (s.lists ?? []).map(({ values }) => {
      const column = columnName(at++);
      const sheet = names[sheets.length - 1] ?? '';
      return values.length
        ? `'${escape(sheet)}'!$${column}$1:$${column}$${String(values.length)}`
        : null;
    }),
  );

  const main = 'http://schemas.openxmlformats.org';
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const each = (f: (i: number) => string) => sheets.map((_, i) => f(i + 1)).join('');
  const files: Record<string, string> = {
    '[Content_Types].xml':
      `${head}<Types xmlns="${main}/package/2006/content-types">` +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      `<Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/>` +
      each(
        (n) =>
          `<Override PartName="/xl/worksheets/sheet${String(n)}.xml" ContentType="${type}.worksheet+xml"/>`,
      ) +
      '</Types>',
    '_rels/.rels':
      `${head}<Relationships xmlns="${main}/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="${main}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':
      `${head}<workbook xmlns="${main}/spreadsheetml/2006/main" xmlns:r="${main}/officeDocument/2006/relationships"><sheets>` +
      each(
        (n) =>
          `<sheet name="${escape(names[n - 1] ?? '')}" sheetId="${String(n)}"${n > given.length ? ' state="hidden"' : ''} r:id="rId${String(n)}"/>`,
      ) +
      '</sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      `${head}<Relationships xmlns="${main}/package/2006/relationships">` +
      each(
        (n) =>
          `<Relationship Id="rId${String(n)}" Type="${main}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${String(n)}.xml"/>`,
      ) +
      `<Relationship Id="rId${String(sheets.length + 1)}" Type="${main}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': STYLES,
  };
  sheets.forEach((s, i) => {
    files[`xl/worksheets/sheet${String(i + 1)}.xml`] = sheetXml(s, refs[i] ?? []);
  });
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])), {
    level: 6,
  }) as Uint8Array<ArrayBuffer>;
}
