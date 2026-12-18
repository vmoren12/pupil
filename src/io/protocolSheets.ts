import { METHOD_GROUPS } from '../domain/methods';
import { CODE_COLORS } from '../domain/palette';
import { TEMPLATES } from '../domain/templates';
import type { Protocol } from '../domain/types';
import { t, type Key } from '../i18n';
import type { Cell, Sheet } from './table';

export const METHODS = METHOD_GROUPS.flatMap((g) => [...g.methods]);
export const KINDS = ['point', 'state'] as const;
export const VALENCES = ['problem', 'alternative', 'neutral'] as const;
export const SCOPES = ['session', 'event'] as const;
export const VARIABLE_TYPES = [
  'single',
  'multiple',
  'scale',
  'boolean',
  'number',
  'text',
  'datetime',
] as const;
export const TERMS = ['antecedent', 'consequence'] as const;
export const FUNCTIONS = ['attention', 'escape', 'tangible', 'automatic'] as const;
export const ROLES = ['focal', 'comparison', 'group'] as const;

/** Columnes de cada full, en l'ordre en què s'escriuen. En llegir, l'ordre és igual. */
export const COLUMNS = {
  protocol: ['name', 'description', 'method', 'interval', 'pause', 'session'],
  codes: [
    'name',
    'abbreviation',
    'kind',
    'group',
    'exclusive',
    'exhaustive',
    'color',
    'shortcut',
    'definition',
    'inclusion',
    'exclusion',
    'example',
    'counterexample',
    'valence',
    'replacement',
  ],
  modifiers: ['code', 'dimension', 'values'],
  variables: ['name', 'scope', 'type', 'options', 'required'],
  abc: ['term', 'label', 'function'],
  subjects: ['code', 'course', 'group', 'role'],
} as const;
export type SheetId = keyof typeof COLUMNS;

export const yesNo = (value: boolean) => t(value ? 'common.yes' : 'common.no');
export const colorLabel = (hex: string) => {
  const known = CODE_COLORS.find((c) => c.hex === hex.toLowerCase());
  return known ? t(`color.${known.name}`) : hex;
};
const join = (values: string[]) => values.join('; ');
const yesNoList = () => [yesNo(true), yesNo(false)];

/** Valors de les llistes desplegables. */
const LISTS: { [S in SheetId]?: Record<string, () => string[]> } = {
  protocol: { method: () => METHODS.map((m) => t(`method.${m}`)) },
  codes: {
    kind: () => KINDS.map((k) => t(`io.kind.${k}`)),
    exclusive: yesNoList,
    exhaustive: yesNoList,
    color: () => CODE_COLORS.map((c) => t(`color.${c.name}`)),
    valence: () => VALENCES.map((v) => t(`code.valence.${v}`)),
  },
  variables: {
    scope: () => SCOPES.map((s) => t(`io.scope.${s}`)),
    type: () => VARIABLE_TYPES.map((v) => t(`io.type.${v}`)),
    required: yesNoList,
  },
  abc: {
    term: () => TERMS.map((x) => t(`io.term.${x}`)),
    function: () => FUNCTIONS.map((f) => t(`abc.fn.${f}`)),
  },
  subjects: { role: () => ROLES.map((r) => t(`subject.role.${r}`)) },
};

function sheet(id: SheetId, rows: Cell[][]): Sheet {
  const columns: readonly string[] = COLUMNS[id];
  return {
    name: t(`io.sheet.${id}`),
    rows: [columns.map((c) => t(`io.col.${c}` as Key)), ...rows],
    widths: columns.map((c) =>
      ['definition', 'inclusion', 'exclusion', 'example', 'counterexample', 'description'].includes(
        c,
      )
        ? 44
        : ['name', 'label', 'options', 'values', 'method', 'dimension', 'function'].includes(c)
          ? 28
          : 16,
    ),
    lists: Object.entries(LISTS[id] ?? {}).map(([column, values]) => ({
      column: columns.indexOf(column),
      values: values(),
    })),
  };
}

function protocolRows(p: Protocol): Record<SheetId, Cell[][]> {
  const { params } = p.method;
  const code = (id: string | null) => p.codes.find((c) => c.id === id)?.name ?? '';
  const minutes =
    'sessionMinutes' in params
      ? params.sessionMinutes
      : 'intervalCount' in params
        ? Math.round((params.intervalCount * (params.intervalSeconds + params.recordSeconds)) / 6) /
          10
        : null;
  return {
    protocol: [
      [
        p.name,
        p.description,
        t(`method.${p.method.id}`),
        'intervalSeconds' in params ? params.intervalSeconds : null,
        'recordSeconds' in params ? params.recordSeconds : null,
        minutes,
      ],
    ],
    codes: p.codes.map((c) => {
      const group = p.groups.find((g) => g.id === c.groupId);
      return [
        c.name,
        c.abbreviation,
        t(`io.kind.${c.kind}`),
        group?.name ?? '',
        group ? yesNo(group.exclusive) : '',
        group ? yesNo(group.exhaustive) : '',
        colorLabel(c.color),
        c.shortcut,
        c.definition,
        c.inclusion,
        c.exclusion,
        c.example,
        c.counterexample,
        t(`code.valence.${c.valence}`),
        code(c.replacementCodeId),
      ];
    }),
    modifiers: p.modifiers.map((m) => [join(m.codeIds.map(code)), m.name, join(m.values)]),
    variables: p.variables.map((v) => [
      v.name,
      t(`io.scope.${v.scope}`),
      t(`io.type.${v.type}`),
      join(v.options),
      yesNo(v.required),
    ]),
    abc: [
      ...p.antecedents.map((a) => [t('io.term.antecedent'), a.label, '']),
      ...p.consequences.map((c) => [
        t('io.term.consequence'),
        c.label,
        c.fn ? t(`abc.fn.${c.fn}`) : '',
      ]),
    ],
    subjects: [],
  };
}

const IDS = Object.keys(COLUMNS) as SheetId[];

/** El protocol en el mateix format que la plantilla: es pot retocar a l'Excel i tornar a importar. */
export function protocolSheets(p: Protocol): Sheet[] {
  const rows = protocolRows(p);
  return IDS.filter((id) => id !== 'subjects').map((id) => sheet(id, rows[id]));
}

const HELP = {
  'protocol.name': 'io.help.protocol.name',
  'protocol.method': 'io.help.protocol.method',
  'protocol.interval': 'io.help.protocol.interval',
  'protocol.pause': 'io.help.protocol.pause',
  'protocol.session': 'io.help.protocol.session',
  'codes.name': 'io.help.codes.name',
  'codes.abbreviation': 'io.help.codes.abbreviation',
  'codes.kind': 'io.help.codes.kind',
  'codes.group': 'io.help.codes.group',
  'codes.exclusive': 'io.help.codes.exclusive',
  'codes.exhaustive': 'io.help.codes.exhaustive',
  'codes.color': 'io.help.codes.color',
  'codes.shortcut': 'io.help.codes.shortcut',
  'codes.definition': 'io.help.codes.definition',
  'codes.valence': 'io.help.codes.valence',
  'codes.replacement': 'io.help.codes.replacement',
  'modifiers.code': 'io.help.modifiers.code',
  'modifiers.dimension': 'io.help.modifiers.dimension',
  'modifiers.values': 'io.help.modifiers.values',
  'variables.scope': 'io.help.variables.scope',
  'variables.options': 'io.help.variables.options',
  'abc.term': 'io.help.abc.term',
  'abc.function': 'io.help.abc.function',
  'subjects.code': 'io.help.subjects.code',
} as const satisfies Record<string, Key>;

/** Plantilla per omplir: fulls buits amb llistes desplegables i instruccions amb un exemple real. */
export function templateSheets(): Sheet[] {
  const [sample] = TEMPLATES;
  if (!sample) return [];
  const rows = { ...protocolRows(sample), subjects: [['A01', '4t', 'B', t('subject.role.focal')]] };
  // Dels exemples interessa una fila que tingui tantes columnes plenes com sigui possible.
  const example = (id: SheetId): Cell[] =>
    [...rows[id]].sort(
      (a, b) => b.filter((c) => c !== '').length - a.filter((c) => c !== '').length,
    )[0] ?? [];
  const help: Cell[][] = IDS.flatMap((id) =>
    COLUMNS[id].map((column, j) => {
      const text = HELP[`${id}.${column}` as keyof typeof HELP] as Key | undefined;
      return [
        t(`io.sheet.${id}`),
        t(`io.col.${column}` as Key),
        text ? t(text) : '',
        example(id)[j] ?? '',
      ];
    }),
  );
  return [
    {
      name: t('io.sheet.help'),
      widths: [16, 22, 70, 60],
      rows: [
        [t('io.col.sheet'), t('io.col.column'), t('io.col.what'), t('io.col.sample')],
        ['', '', t('io.help.start'), ''],
        ...help,
      ],
    },
    ...IDS.map((id) => sheet(id, [])),
  ];
}
