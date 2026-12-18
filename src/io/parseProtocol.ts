import { newId } from '../domain/id';
import { CODE_COLORS } from '../domain/palette';
import {
  abbreviate,
  createCode,
  createProtocol,
  MAX_ABBREVIATION,
  suggestShortcut,
} from '../domain/protocol';
import { defaultMethod } from '../domain/methods';
import type { BehaviorCode, Method, Protocol, SubjectRole } from '../domain/types';
import { t, type Key } from '../i18n';
import {
  COLUMNS,
  FUNCTIONS,
  KINDS,
  METHODS,
  ROLES,
  SCOPES,
  TERMS,
  VALENCES,
  VARIABLE_TYPES,
  type SheetId,
} from './protocolSheets';
import { key, type TextTable } from './table';

export interface Problem {
  /** On és: full, fila i columna. */
  where: string;
  text: string;
}
export interface SubjectRow {
  code: string;
  course: string;
  group: string;
  role: SubjectRole;
}
export interface ParsedProtocol {
  protocol: Protocol;
  subjects: SubjectRow[];
  problems: Problem[];
}

/** Altres maneres d'escriure una capçalera, ja sense accents. */
const ALIASES: Partial<Record<string, string[]>> = {
  name: ['conducta', 'codi', 'nom del codi', 'nombre', 'name', 'nom de la conducta'],
  abbreviation: ['codi', 'abr', 'abrev', 'sigla', 'sigles', 'abreviatura codi'],
  definition: ['definicio operativa', 'definicion'],
  inclusion: ['s hi inclou', 'criteris d inclusio', 'inclou'],
  exclusion: ['no s hi inclou', 'criteris d exclusio', 'exclou'],
  shortcut: ['drecera', 'tecla de drecera'],
  interval: ['durada interval', 'interval'],
  pause: ['temps per registrar', 'pausa'],
  session: ['durada sessio', 'durada'],
  exclusive: ['excloents', 'exclusiu'],
  dimension: ['modificador', 'nom'],
  code: ['codis', 'subjecte'],
  label: ['nom', 'text'],
  term: ['a c', 'a o c'],
};

interface Row {
  number: number;
  get: (column: string) => string;
}

/** Troba la fila de capçalera encara que hi hagi un títol a sobre. */
function readSheet(table: TextTable, id: SheetId, problems: Problem[]): Row[] | null {
  const columns: readonly string[] = COLUMNS[id];
  const exact = (header: string) => {
    const text = key(header);
    return text ? columns.find((c) => key(t(`io.col.${c}` as Key)) === text) : undefined;
  };
  const alike = (header: string, taken: ReadonlyMap<string, number>) =>
    columns.find((c) => !taken.has(c) && ALIASES[c]?.includes(key(header)));
  const needed = { codes: 'name', modifiers: 'dimension', variables: 'name', abc: 'label' };
  const main = id in needed ? needed[id as keyof typeof needed] : columns[0];
  const top = table.rows
    .slice(0, 10)
    .findIndex((r) =>
      r.some((c) => exact(c) === main || (main !== undefined && ALIASES[main]?.includes(key(c)))),
    );
  if (top < 0) return null;
  const positions = new Map<string, number>();
  const headers = table.rows[top] ?? [];
  // Primer els noms exactes: en una taula amb «Codi» i «Nom», el nom és «Nom».
  headers.forEach((header, j) => {
    const column = exact(header);
    if (column && !positions.has(column)) positions.set(column, j);
  });
  headers.forEach((header, j) => {
    if (!header || exact(header)) return;
    const column = alike(header, positions);
    if (column) positions.set(column, j);
    else
      problems.push({
        where: table.name,
        text: t('io.problem.unknownColumn', { value: header }),
      });
  });
  return table.rows
    .map((cells, i) => ({
      number: i + 1,
      empty: cells.every((c) => c === ''),
      get: (column: string) => cells[positions.get(column) ?? -1] ?? '',
    }))
    .filter((r) => r.number > top + 1 && !r.empty);
}

const split = (text: string) => [
  ...new Set(
    text
      .split(/[;\n|]/)
      .map((v) => v.trim())
      .filter(Boolean),
  ),
];
const number = (text: string) => {
  const n = Number(text.replace(',', '.'));
  return text !== '' && Number.isFinite(n) && n > 0 ? n : null;
};
const isYes = (text: string) => ['si', 'x', '1', 'true', 'cert', 'yes', 's'].includes(key(text));

/** Converteix els fulls en un protocol. Tot el que corregeix o no entén, ho explica. */
export function parseProtocol(tables: TextTable[], fallbackName: string): ParsedProtocol | null {
  const problems: Problem[] = [];
  const find = (id: SheetId) => tables.find((x) => key(x.name) === key(t(`io.sheet.${id}`)));
  const rowsOf = (id: SheetId): Row[] => {
    const table = find(id);
    return (table && readSheet(table, id, problems)) ?? [];
  };
  const report = (id: SheetId, row: Row, column: string | null, text: string) => {
    const place = { sheet: t(`io.sheet.${id}`), row: row.number };
    problems.push({
      text,
      where: column
        ? t('io.where.column', { ...place, column: t(`io.col.${column}` as Key) })
        : t('io.where', place),
    });
  };
  /** Un valor d'una llista tancada; si no s'entén, el primer i un avís. */
  const choose = <T extends string>(
    id: SheetId,
    row: Row,
    column: string,
    options: readonly T[],
    label: (option: T) => string,
    fallback: T,
  ): T => {
    const text = key(row.get(column));
    if (!text) return fallback;
    const found =
      options.find((o) => key(label(o)) === text) ??
      options.find((o) => text.length >= 3 && key(label(o)).startsWith(text)) ??
      options.find((o) => text.startsWith(key(label(o))));
    if (found) return found;
    report(
      id,
      row,
      column,
      t('io.problem.value', { value: row.get(column), fix: label(fallback) }),
    );
    return fallback;
  };

  // ---------- Codis ----------
  // Un .csv sol es llegeix com a full de codis, es digui com es digui.
  const codesTable = find('codes') ?? (tables.length === 1 ? tables[0] : undefined);
  const codeRows = codesTable ? readSheet(codesTable, 'codes', problems) : null;
  if (!codeRows) return null;

  const [general] = rowsOf('protocol');
  const methodId = general
    ? choose('protocol', general, 'method', METHODS, (m) => t(`method.${m}`), 'mixed')
    : 'mixed';
  const protocol = createProtocol(general?.get('name') || fallbackName, methodId);
  protocol.description = general?.get('description') ?? '';
  if (general) protocol.method = withTimes(protocol.method, general, report);

  const { codes, groups } = protocol;
  const replacements: [BehaviorCode, Row][] = [];
  for (const row of codeRows) {
    const given = row.get('name');
    if (!given) {
      report('codes', row, 'name', t('io.problem.noName'));
      continue;
    }
    let name = given;
    for (let n = 2; codes.some((c) => key(c.name) === key(name)); n++)
      name = `${given} (${String(n)})`;
    if (name !== given)
      report('codes', row, 'name', t('io.problem.duplicateName', { value: given, fix: name }));
    const code = createCode(name, codes, protocol.method.id);

    const abbreviation = row.get('abbreviation').toUpperCase();
    if (abbreviation) {
      const taken = codes.map((c) => c.abbreviation);
      if (abbreviation.length > MAX_ABBREVIATION) {
        code.abbreviation = abbreviate(name, taken);
        report(
          'codes',
          row,
          'abbreviation',
          t('io.problem.longAbbreviation', { value: abbreviation, fix: code.abbreviation }),
        );
      } else if (taken.includes(abbreviation)) {
        code.abbreviation = abbreviate(name, taken);
        report(
          'codes',
          row,
          'abbreviation',
          t('io.problem.abbreviation', { value: abbreviation, fix: code.abbreviation }),
        );
      } else code.abbreviation = abbreviation;
    }

    const shortcut = key(row.get('shortcut'));
    if (shortcut) {
      const taken = codes.map((c) => c.shortcut);
      if (/^[a-z0-9]$/.test(shortcut) && !taken.includes(shortcut)) code.shortcut = shortcut;
      else {
        code.shortcut = suggestShortcut(name, taken);
        report(
          'codes',
          row,
          'shortcut',
          t(taken.includes(shortcut) ? 'io.problem.shortcut' : 'io.problem.value', {
            value: row.get('shortcut'),
            fix: code.shortcut,
          }),
        );
      }
    }

    code.kind = choose('codes', row, 'kind', KINDS, (k) => t(`io.kind.${k}`), code.kind);
    code.valence = choose(
      'codes',
      row,
      'valence',
      VALENCES,
      (v) => t(`code.valence.${v}`),
      'problem',
    );

    const color = row.get('color');
    if (color) {
      const hex = /^#?([0-9a-f]{6})$/i.exec(color)?.[1];
      const named = CODE_COLORS.find((c) => key(t(`color.${c.name}`)) === key(color));
      if (hex) code.color = `#${hex.toLowerCase()}`;
      else if (named) code.color = named.hex;
      else {
        const fix = CODE_COLORS.find((c) => c.hex === code.color);
        report(
          'codes',
          row,
          'color',
          t('io.problem.color', { value: color, fix: fix ? t(`color.${fix.name}`) : code.color }),
        );
      }
    }

    const groupName = row.get('group');
    if (groupName) {
      let group = groups.find((g) => key(g.name) === key(groupName));
      if (!group) {
        group = { id: newId(), name: groupName, exclusive: false, exhaustive: false };
        groups.push(group);
      }
      group.exclusive ||= isYes(row.get('exclusive')) || isYes(row.get('exhaustive'));
      group.exhaustive ||= isYes(row.get('exhaustive'));
      code.groupId = group.id;
    }
    for (const field of [
      'definition',
      'inclusion',
      'exclusion',
      'example',
      'counterexample',
    ] as const)
      code[field] = row.get(field);
    codes.push(code);
    if (row.get('replacement')) replacements.push([code, row]);
  }
  if (codes.length === 0) return null;

  const codeNamed = (text: string) =>
    codes.find((c) => key(c.name) === key(text)) ??
    codes.find((c) => key(c.abbreviation) === key(text));
  for (const [code, row] of replacements) {
    const target = codeNamed(row.get('replacement'));
    if (target && target !== code) code.replacementCodeId = target.id;
    else
      report(
        'codes',
        row,
        'replacement',
        t('io.problem.unknownCode', { value: row.get('replacement') }),
      );
  }

  // ---------- Modificadors i variables ----------
  for (const row of rowsOf('modifiers')) {
    const name = row.get('dimension');
    const values = split(row.get('values'));
    if (!name || values.length === 0) {
      report(
        'modifiers',
        row,
        null,
        name ? t('io.problem.noValues', { value: name }) : t('io.problem.noName'),
      );
      continue;
    }
    const wanted = split(row.get('code'));
    const codeIds = wanted.flatMap((text) => {
      const code = codeNamed(text);
      if (!code) report('modifiers', row, 'code', t('io.problem.unknownCode', { value: text }));
      return code ? [code.id] : [];
    });
    if (wanted.length > 0 && codeIds.length === 0) continue;
    // Una fila per codi amb la mateixa dimensió i els mateixos valors és un sol modificador.
    const same = protocol.modifiers.find(
      (m) => key(m.name) === key(name) && m.values.join() === values.join() && m.codeIds.length > 0,
    );
    if (same && codeIds.length > 0) same.codeIds = [...new Set([...same.codeIds, ...codeIds])];
    else protocol.modifiers.push({ id: newId(), name, values, codeIds });
  }
  for (const row of rowsOf('variables')) {
    const name = row.get('name');
    if (!name) {
      report('variables', row, 'name', t('io.problem.noName'));
      continue;
    }
    const options = split(row.get('options'));
    const type = choose(
      'variables',
      row,
      'type',
      VARIABLE_TYPES,
      (v) => t(`io.type.${v}`),
      options.length > 0 ? 'single' : 'text',
    );
    if (['single', 'multiple'].includes(type) && options.length === 0) {
      report('variables', row, 'options', t('io.problem.noValues', { value: name }));
      continue;
    }
    protocol.variables.push({
      id: newId(),
      name,
      type,
      options,
      scope: choose('variables', row, 'scope', SCOPES, (s) => t(`io.scope.${s}`), 'session'),
      required: isYes(row.get('required')),
    });
  }

  // ---------- ABC: si el full en porta, substitueix la llista de partida ----------
  let term: (typeof TERMS)[number] = 'antecedent';
  const terms = rowsOf('abc').flatMap((row) => {
    const label = row.get('label');
    if (!label) return [];
    // S'accepta «A», «Antecedent» o el text de la llista; en blanc, és com la fila de sobre.
    const letter = key(row.get('term')).charAt(0);
    if (letter === 'a') term = 'antecedent';
    else if (letter === 'c') term = 'consequence';
    else if (letter)
      report(
        'abc',
        row,
        'term',
        t('io.problem.value', { value: row.get('term'), fix: t(`io.term.${term}`) }),
      );
    const fn = row.get('function')
      ? choose(
          'abc',
          row,
          'function',
          [...FUNCTIONS, 'none'] as const,
          (f) => t(`abc.fn.${f}`),
          'none',
        )
      : 'none';
    return [{ id: newId(), label, term, fn: fn === 'none' ? null : fn }];
  });
  const antecedents = terms.filter((x) => x.term === 'antecedent');
  const consequences = terms.filter((x) => x.term === 'consequence');
  if (antecedents.length > 0)
    protocol.antecedents = antecedents.map(({ id, label }) => ({ id, label }));
  if (consequences.length > 0)
    protocol.consequences = consequences.map(({ id, label, fn }) => ({ id, label, fn }));

  const subjects: SubjectRow[] = [];
  for (const row of rowsOf('subjects')) {
    const code = row.get('code');
    if (!code || subjects.some((s) => key(s.code) === key(code))) continue;
    subjects.push({
      code,
      course: row.get('course'),
      group: row.get('group'),
      role: choose(
        'subjects',
        row,
        'role',
        ROLES,
        (r) => t(`subject.role.${r}`),
        subjects.length === 0 ? 'focal' : 'comparison',
      ),
    });
  }
  return { protocol, subjects, problems };
}

function withTimes(
  method: Method,
  row: Row,
  report: (id: SheetId, row: Row, column: string, text: string) => void,
): Method {
  const params: Record<string, unknown> = { ...defaultMethod(method.id).params };
  const read = (column: 'interval' | 'pause' | 'session', fallback: number) => {
    const text = row.get(column);
    if (!text) return null;
    const value = number(text);
    if (value === null)
      report('protocol', row, column, t('io.problem.number', { value: text, fix: fallback }));
    return value;
  };
  const current = Number(params.intervalSeconds ?? 0);
  if ('intervalSeconds' in params)
    params.intervalSeconds = Math.round(read('interval', current) ?? current);
  // Aquí un zero és correcte: vol dir que els intervals van seguits.
  if ('recordSeconds' in params)
    params.recordSeconds = row.get('pause') === '0' ? 0 : Math.round(read('pause', 0) ?? 0);
  if ('sessionMinutes' in params) {
    const given = read('session', 20);
    params.sessionMinutes = row.get('session') === '' ? null : Math.round(given ?? 20);
  } else if ('intervalCount' in params) {
    const minutes = read('session', 20) ?? 20;
    params.intervalCount = Math.max(
      1,
      Math.round(
        (minutes * 60) / (Number(params.intervalSeconds) + Number(params.recordSeconds ?? 0)),
      ),
    );
  }
  return { ...method, params } as Method;
}
