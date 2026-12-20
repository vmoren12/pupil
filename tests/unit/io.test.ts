import { beforeAll, describe, expect, it } from 'vitest';
import { read, utils } from 'xlsx';
import { exampleData } from '../../src/domain/example';
import { TEMPLATES } from '../../src/domain/templates';
import type { Case, Phase, Protocol, Subject } from '../../src/domain/types';
import type { SessionBundle } from '../../src/domain/session';
import { decodeText, detectSeparator, parseCsv, toCsv } from '../../src/io/csv';
import { caseSheets, longRows, type ExportSource } from '../../src/io/exportData';
import {
  buildSessions,
  fileCodes,
  groupSessions,
  guessMapping,
  parseDate,
  parseTime,
  readRows,
} from '../../src/io/importSessions';
import { parseProtocol } from '../../src/io/parseProtocol';
import { protocolJson, readProtocolJson } from '../../src/io/protocolFile';
import { METHODS, protocolSheets, templateSheets } from '../../src/io/protocolSheets';
import { defaultMethod } from '../../src/domain/methods';
import { t } from '../../src/i18n';
import { readTables, ReadError } from '../../src/io/readTables';
import { columnName, writeXlsx } from '../../src/io/xlsx';
import type { Sheet } from '../../src/io/table';

const template = TEMPLATES[0] as Protocol;
const asFile = (content: BlobPart, name: string) => new File([content], name);
const tablesOf = (sheets: Sheet[]) => readTables([asFile(writeXlsx(sheets), 'x.xlsx')]);

describe('csv', () => {
  it('detecta el separador fora de les cometes', () => {
    expect(detectSeparator('a;b;c\n1,2;3;4')).toBe(';');
    expect(detectSeparator('"a;b",c,d\n')).toBe(',');
    expect(detectSeparator('a\tb\n')).toBe('\t');
  });
  it('llegeix cometes, salts de línia i cometes dobles', () => {
    expect(parseCsv('a;"b ""x""\nc"\r\n1;2')).toEqual([
      ['a', 'b "x"\nc'],
      ['1', '2'],
    ]);
  });
  it('reconeix els accents d’un fitxer del Windows', () => {
    expect(decodeText(new Uint8Array([0x64, 0x65, 0x66, 0x69, 0x6e, 0x69, 0x63, 0x69, 0xf3]))).toBe(
      'definició',
    );
    expect(decodeText(new TextEncoder().encode('\uFEFFdefinició'))).toBe('definició');
  });
  it('no deixa passar fórmules i escriu decimals amb coma', () => {
    expect(toCsv([['=1+1', -2.5, 'a;b']])).toBe(`\uFEFF'=1+1;-2,5;"a;b"\r\n`);
  });
});

describe('xlsx', () => {
  it('anomena les columnes', () => {
    expect([0, 25, 26, 701, 702].map(columnName)).toEqual(['A', 'Z', 'AA', 'ZZ', 'AAA']);
  });
  it('escriu un llibre que un altre programa pot llegir', () => {
    const at = new Date(2026, 11, 2, 11, 1).getTime();
    const bytes = writeXlsx([
      {
        name: 'Un/dos',
        rows: [
          ['Text', 'Número', 'Data'],
          ['<a> & "b"\u0001', 1.5, { at }],
        ],
        lists: [{ column: 0, values: ['a, b', 'c'] }],
      },
    ]);
    const book = read(bytes, { type: 'array', cellDates: true });
    expect(book.SheetNames).toEqual(['Un dos', 'Llistes']);
    const sheet = book.Sheets['Un dos'];
    expect(sheet?.A2?.v).toBe('<a> & "b"');
    expect(sheet?.B2?.v).toBe(1.5);
    expect(utils.sheet_to_json(sheet ?? {}, { raw: false, dateNF: 'yyyy-mm-dd hh:mm' })).toEqual([
      { Text: '<a> & "b"', Número: '1.5', Data: '2026-12-02 11:01' },
    ]);
  });
  it('un fitxer que no és un full dona un error clar', async () => {
    await expect(readTables([asFile('hola', 'x.xlsx')])).rejects.toThrow(ReadError);
    await expect(readTables([asFile('', 'x.csv')])).rejects.toMatchObject({ problem: 'empty' });
  });
});

describe('protocol en un full de càlcul', () => {
  /** Sense identificadors, que es fan nous en importar. */
  const shape = (p: Protocol) => {
    const code = (id: string | null) => p.codes.find((c) => c.id === id)?.name ?? null;
    return {
      name: p.name,
      method: p.method,
      codes: p.codes.map((c) => ({
        ...c,
        id: '',
        groupId: p.groups.find((g) => g.id === c.groupId)?.name ?? null,
        replacementCodeId: code(c.replacementCodeId),
      })),
      modifiers: p.modifiers.map((m) => ({ ...m, id: '', codeIds: m.codeIds.map(code) })),
      variables: p.variables.map((v) => ({ ...v, id: '' })),
      antecedents: p.antecedents.map((a) => a.label),
      consequences: p.consequences.map((c) => [c.label, c.fn]),
    };
  };
  // Aquests mètodes tenen paràmetres que el full no recull.
  const complete = TEMPLATES.filter((p) =>
    ['mixed', 'event', 'comparison', 'momentary', 'partialInterval'].includes(p.method.id),
  );
  it.each(complete.map((p) => [p.name, p] as const))('«%s» va i torna igual', async (_, p) => {
    const parsed = parseProtocol(await tablesOf(protocolSheets(p)), 'x');
    expect(parsed?.problems).toEqual([]);
    expect(parsed && shape(parsed.protocol)).toEqual(shape(p));
  });
  it('la plantilla buida encara no té cap conducta', async () => {
    const tables = await tablesOf(templateSheets());
    expect(tables.map((x) => x.name)).toContain('Instruccions');
    expect(parseProtocol(tables, 'x')).toBeNull();
  });
  it('un .csv sol serveix, amb altres noms de columna i un títol a sobre', () => {
    const parsed = parseProtocol(
      [
        {
          name: 'el meu registre',
          rows: [
            ['Registre 4t B'],
            ['Codi', 'Nom', 'Definició operativa'],
            ['CR', 'Cridar', 'Alça la veu'],
          ],
        },
      ],
      'el meu registre',
    );
    expect(parsed?.protocol.name).toBe('el meu registre');
    expect(parsed?.protocol.codes[0]).toMatchObject({
      name: 'Cridar',
      abbreviation: 'CR',
      definition: 'Alça la veu',
    });
  });
  it('resol els duplicats i diu on són els errors', () => {
    const parsed = parseProtocol(
      [
        {
          name: 'Codis',
          rows: [
            ['Nom', 'Abreviatura', 'Tipus', 'Tecla', 'Color'],
            ['Cridar', 'CR', 'puntual', 'c', 'Llima'],
            ['cridar', 'CR', 'durada', 'c', 'fúcsia'],
            ['', 'X', '', '', ''],
          ],
        },
      ],
      'x',
    );
    const codes = parsed?.protocol.codes ?? [];
    expect(codes.map((c) => c.name)).toEqual(['Cridar', 'cridar (2)']);
    expect(new Set(codes.map((c) => c.abbreviation)).size).toBe(2);
    expect(new Set(codes.map((c) => c.shortcut)).size).toBe(2);
    expect(parsed?.problems.map((p) => p.where)).toEqual([
      'Codis, fila 3, Nom',
      'Codis, fila 3, Abreviatura',
      'Codis, fila 3, Tecla',
      'Codis, fila 3, Tipus',
      'Codis, fila 3, Color',
      'Codis, fila 4, Nom',
    ]);
  });
});

describe('protocol en .json', () => {
  it('va i torna igual', () => {
    const p = readProtocolJson(protocolJson({ ...template, id: 'p1' }));
    expect(p).toMatchObject({
      id: 'p1',
      origin: 'own',
      codes: template.codes,
      method: template.method,
    });
  });
  it('rebutja el que no és un protocol i neteja el que no toca', () => {
    expect(readProtocolJson('{')).toBe('invalid');
    expect(readProtocolJson('{"format":"pupil-copia"}')).toBe('invalid');
    expect(readProtocolJson('{"format":"pupil-protocol","version":9,"protocol":{}}')).toBe('newer');
    const odd = readProtocolJson(
      JSON.stringify({
        format: 'pupil-protocol',
        version: 1,
        protocol: {
          id: 'x',
          method: { id: 'momentary', params: { intervalSeconds: 0, intervalCount: 'molts' } },
          codes: [{ id: 'a', name: 'A', color: 'url(x)', kind: 'cap' }, null, 'b'],
        },
      }),
    );
    expect(odd).toMatchObject({
      method: { params: { intervalSeconds: 15, intervalCount: 80 } },
      codes: [{ id: 'a', kind: 'point' }],
    });
    expect((odd as Protocol).codes[0]?.color).toMatch(/^#[0-9a-f]{6}$/);
  });
  it('llegeix els protocols exportats quan l’app es deia Observia', () => {
    const old = JSON.stringify({
      format: 'observia-protocol',
      version: 1,
      protocol: { id: 'x', codes: [{ id: 'a', name: 'A', kind: 'point' }] },
    });
    expect(readProtocolJson(old)).toMatchObject({ codes: [{ id: 'a', name: 'A' }] });
  });
});

describe('exportació d’un cas', () => {
  let source: ExportSource;
  beforeAll(() => {
    const data = exampleData(new Date(2026, 11, 17).getTime());
    const rows = <T>(name: string) => (data as unknown as Record<string, unknown[]>)[name] as T[];
    const theCase = rows<Case>('cases')[0] as Case;
    const own = <T extends { sessionId: string }>(name: string, id: string) =>
      rows<T>(name).filter((x) => x.sessionId === id);
    source = {
      case: theCase,
      subjects: rows<Subject>('subjects').filter((s) => s.caseId === theCase.id),
      phases: rows<Phase>('phases').filter((p) => p.caseId === theCase.id),
      bundles: rows<SessionBundle['session']>('sessions')
        .filter((s) => s.caseId === theCase.id)
        .map((session) => ({
          session,
          events: own('events', session.id),
          intervals: data.intervals ? own('intervals', session.id) : [],
          comments: [],
        })),
    };
  });
  it('té una fila per esdeveniment', () => {
    const events = source.bundles.reduce((n, b) => n + b.events.length, 0);
    const [head, ...rows] = longRows(source);
    expect(rows).toHaveLength(events);
    expect(rows.every((r) => r.length === head?.length)).toBe(true);
  });
  it('el llibre es pot llegir i els totals quadren', () => {
    const book = read(writeXlsx(caseSheets(source)), { type: 'array' });
    expect(book.SheetNames).toEqual([
      'Sessions',
      'Esdeveniments',
      'Resum per codi',
      'Resum per sessió',
      'Transicions',
      'ABC',
    ]);
    const rows = utils.sheet_to_json<Record<string, number>>(book.Sheets['Resum per codi'] ?? {});
    expect(rows[0]).toHaveProperty('Vegades');
  });
});

describe('importació de sessions', () => {
  it('entén els temps i les dates', () => {
    expect(['75,5', '1:15', '1:02:03.5', '0', 'ara', '-3'].map(parseTime)).toEqual([
      75_500,
      75_000,
      3_723_500,
      0,
      null,
      null,
    ]);
    expect(parseDate('2026-12-02 11:01')).toBe(new Date(2026, 11, 2, 11, 1).getTime());
    expect(parseDate('2/12/26')).toBe(new Date(2026, 11, 2, 9).getTime());
    expect(parseDate('31/02/2026')).toBeNull();
  });
  it('llegeix una taula llarga i en fa sessions', () => {
    const table = {
      name: 'dades',
      rows: [
        ['Sessió', 'Data', 'Alumne', 'Conducta', 'Inici (s)', 'Fi (s)'],
        ['1', '2/12/2026 10:00', 'A01', 'AP', '10', ''],
        ['1', '2/12/2026 10:00', 'A01', 'Treballar en la tasca', '20', '80'],
        ['2', '3/12/2026 10:00', 'A01', 'AP', '0:05', ''],
        ['2', '3/12/2026 10:00', 'A01', 'AP', 'aviat', ''],
      ],
    };
    const mapping = guessMapping(table.rows[0] ?? []);
    expect(mapping).toMatchObject({ session: 0, date: 1, subject: 2, code: 3, start: 4, end: 5 });
    const { rows, problems } = readRows(table, mapping);
    expect(problems.map((p) => p.where)).toEqual(['Fila 5']);
    expect(groupSessions(rows)).toHaveLength(2);
    expect(fileCodes(rows)).toEqual([
      { name: 'AP', state: false },
      { name: 'Treballar en la tasca', state: true },
    ]);
    const [ap, tt] = ['AP', 'TT'].map((a) => template.codes.find((c) => c.abbreviation === a)?.id);
    const bundles = buildSessions(rows, {
      caseId: 'c',
      protocol: template,
      subjects: [{ id: 's', code: 'a01' } as Subject],
      phases: [],
      codes: new Map([
        ['AP', ap ?? null],
        ['Treballar en la tasca', tt ?? null],
      ]),
      observer: 'X',
      now: 0,
    });
    expect(bundles.map((b) => b.session.effectiveMs)).toEqual([80_000, 5_000]);
    expect(bundles[0]?.session).toMatchObject({ status: 'closed', subjectIds: ['s'] });
    expect(bundles[0]?.events.map((e) => [e.codeId, e.startMs, e.endMs])).toEqual([
      [ap, 10_000, null],
      [tt, 20_000, 80_000],
    ]);
  });
});

describe('prompt per adaptar una graella amb IA', () => {
  const text = t('aiPrompt.text');
  it('l’exemple de fitxer que dona es llegeix sencer, sense perdre res', () => {
    const json = text.slice(text.indexOf('{\n'), text.indexOf('\n\nCamps:'));
    const protocol = readProtocolJson(json);
    if (typeof protocol === 'string') throw new Error(protocol);
    const parsed = (JSON.parse(json) as { protocol: Protocol }).protocol;
    expect(protocol.method).toEqual(parsed.method);
    expect(protocol.codes).toEqual(parsed.codes.map((c) => ({ ...c, replacementCodeId: null })));
    expect(protocol.groups).toEqual(parsed.groups);
    expect(protocol.modifiers).toEqual(parsed.modifiers);
    expect(protocol.variables).toEqual(parsed.variables);
    expect(protocol.consequences).toEqual(parsed.consequences);
  });
  it('anomena tots els mètodes i els seus paràmetres, tal com són a l’app', () => {
    for (const id of METHODS) {
      const params = Object.keys(defaultMethod(id).params);
      expect(text).toContain(`"${id}"`);
      for (const name of params) expect(text).toContain(`"${name}"`);
    }
  });
});
