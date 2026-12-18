import { isAbcEpisode, pathCounts, toEpisode } from '../analysis/abc';
import {
  buildDataset,
  describe,
  NO_FILTER,
  observedProtocols,
  sequencesOf,
  type Dataset,
} from '../analysis/dataset';
import { analyzeSequences } from '../analysis/sequential';
import { summarize, type CodeSummary } from '../analysis/summary';
import { intervalTiming, type SessionBundle } from '../domain/session';
import type {
  Case,
  ContextVariable,
  Id,
  Phase,
  Protocol,
  Subject,
  VariableValue,
} from '../domain/types';
import { t, type Key } from '../i18n';
import type { Cell, Sheet } from './table';

export interface ExportSource {
  case: Case;
  bundles: SessionBundle[];
  subjects: Subject[];
  phases: Phase[];
}

const seconds = (ms: number | null) => (ms === null ? null : Math.round(ms) / 1000);
const rounded = (value: number | null, digits = 3) =>
  value === null ? null : Number(value.toFixed(digits));

function valueCell(value: VariableValue | undefined): Cell {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return t(value ? 'common.yes' : 'common.no');
  return Array.isArray(value) ? value.join('; ') : value;
}

/** Variables de totes les sessions; les que es diuen igual comparteixen columna. */
function variableColumns(bundles: SessionBundle[], scope: ContextVariable['scope']) {
  const own = (b: SessionBundle) => b.session.protocol.variables.filter((v) => v.scope === scope);
  const names = [...new Set(bundles.flatMap((b) => own(b).map((v) => v.name)))];
  const read = (b: SessionBundle, values: Record<Id, VariableValue>): Cell[] =>
    names.map((name) => {
      const variable = own(b).find((v) => v.name === name);
      return variable ? valueCell(values[variable.id]) : null;
    });
  return { names, read };
}

/** «S01», segons l'ordre de data: és el que relaciona els fulls entre ells. */
const sessionName = (i: number) => `S${String(i + 1).padStart(2, '0')}`;

function prepare(source: ExportSource) {
  const bundles = source.bundles
    .filter((b) => b.session.status !== 'running')
    .sort((a, b) => a.session.startedAt - b.session.startedAt);
  return {
    bundles,
    context: variableColumns(bundles, 'session'),
    phase: (id: Id | null) => source.phases.find((p) => p.id === id)?.label ?? '',
    subject: (id: Id | null) => source.subjects.find((s) => s.id === id)?.code ?? '',
  };
}

const heads = (...keys: Key[]): Cell[] => keys.map((k) => t(k));

const FIXED: Key[] = [
  'out.session',
  'out.date',
  'out.case',
  'out.phase',
  'out.protocol',
  'out.observer',
  'out.subject',
  'out.code',
  'out.abbreviation',
  'out.record',
  'out.start',
  'out.end',
  'out.duration',
  'out.interval',
  'out.value',
  'out.antecedent',
  'out.consequence',
];
const RECORD = FIXED.indexOf('out.record');

/**
 * Taula llarga: una fila per esdeveniment o per interval i codi, amb el context de la sessió
 * repetit. Els intervals sense marcar hi són amb un 0: sense, no es podria calcular cap percentatge.
 */
export function longRows(source: ExportSource): Cell[][] {
  const { bundles, context, phase, subject } = prepare(source);
  const moment = variableColumns(bundles, 'event');
  const modifiers = [
    ...new Set(bundles.flatMap((b) => b.session.protocol.modifiers.map((m) => m.name))),
  ];
  const rows = bundles.flatMap((b, i): Cell[][] => {
    const { session: s } = b;
    const { protocol: p } = s;
    const before: Cell[] = [
      sessionName(i),
      { at: s.startedAt },
      source.case.name,
      phase(s.phaseId),
      p.name,
      s.observer,
    ];
    const after = context.read(b, s.variables);
    const events = b.events.map((e): Cell[] => {
      const code = p.codes.find((c) => c.id === e.codeId);
      const end = code?.kind === 'state' ? (e.endMs ?? s.effectiveMs) : null;
      return [
        ...before,
        subject(e.subjectId),
        code?.name ?? '',
        code?.abbreviation ?? '',
        t('out.record.event'),
        seconds(e.startMs),
        seconds(end),
        end === null ? null : seconds(end - e.startMs),
        null,
        null,
        p.antecedents.find((a) => a.id === e.antecedentId)?.label ?? '',
        p.consequences.find((c) => c.id === e.consequenceId)?.label ?? '',
        ...modifiers.map((name) => {
          const own = p.modifiers.find((m) => m.name === name);
          return own ? (e.modifiers[own.id] ?? null) : null;
        }),
        ...moment.read(b, e.variables),
        ...after,
        e.comment,
      ];
    });
    const timing = intervalTiming(p.method);
    const blank = [...modifiers, ...moment.names].map(() => null);
    const intervals = b.intervals
      .filter((r) => !r.discarded)
      .flatMap((r) =>
        p.codes.map((code): Cell[] => [
          ...before,
          subject(r.subjectId),
          code.name,
          code.abbreviation,
          t('out.record.interval'),
          timing ? seconds(r.index * timing.cycleMs) : null,
          null,
          null,
          r.index + 1,
          r.counts[code.id] ?? (r.codeIds.includes(code.id) ? 1 : 0),
          '',
          '',
          ...blank,
          ...after,
          '',
        ]),
      );
    return [...events, ...intervals];
  });
  const head = [...heads(...FIXED), ...modifiers, ...moment.names, ...context.names];
  return [[...head, t('out.comment')], ...rows];
}

const MEASURES: Key[] = [
  'out.count',
  'out.perMinute',
  'out.total',
  'out.percentTime',
  'out.mean',
  'out.latency',
  'out.percentIntervals',
  'out.rating',
];
const measures = (s: CodeSummary): Cell[] => [
  s.count,
  rounded(s.ratePerMinute),
  seconds(s.totalMs),
  rounded(s.percentTime, 1),
  seconds(s.meanMs),
  seconds(s.latencyMs),
  rounded(s.percentIntervals, 1),
  rounded(s.rating, 2),
];

function transitionRows(data: Dataset, protocol: Protocol): Cell[][] {
  const table = analyzeSequences(sequencesOf(data), data.codes.length, {
    lag: 1,
    excludeSelf: true,
    maxGapMs: null,
    correction: 'bh',
  });
  return data.codes.flatMap((from, i) =>
    data.codes.flatMap((to, j): Cell[][] => {
      const cell = table.cells[i]?.[j];
      if (!cell || cell.observed === 0) return [];
      return [
        [
          protocol.name,
          from.name,
          to.name,
          cell.observed,
          rounded(cell.expected, 2),
          rounded(cell.probability),
          rounded(cell.z, 2),
          rounded(cell.p, 4),
        ],
      ];
    }),
  );
}

function abcRows(data: Dataset, protocol: Protocol): Cell[][] {
  const protocols = data.bundles.map((b) => b.session.protocol);
  const antecedents = protocols.flatMap((p) => p.antecedents);
  const consequences = protocols.flatMap((p) => p.consequences);
  const episodes = data.bundles.flatMap((b) => b.events.filter(isAbcEpisode).map(toEpisode));
  return pathCounts(episodes).map(({ episode: e, count }) => [
    protocol.name,
    antecedents.find((a) => a.id === e.antecedent)?.label ?? '',
    data.codes.find((c) => c.id === e.behavior)?.name ?? '',
    consequences.find((c) => c.id === e.consequence)?.label ?? '',
    count,
  ]);
}

/** Llibre amb totes les dades d'un cas i els resums més habituals. Els fulls buits no hi surten. */
export function caseSheets(source: ExportSource): Sheet[] {
  const { bundles, context, phase, subject } = prepare(source);
  const [head = [], ...long] = longRows(source);
  const only = (kind: 'event' | 'interval') =>
    long.filter((r) => r[RECORD] === t(`out.record.${kind}`));
  const datasets = observedProtocols(bundles).map(({ protocol }) => ({
    protocol,
    data: buildDataset(source.case, bundles, source.subjects, source.phases, {
      ...NO_FILTER,
      protocolId: protocol.id,
    }),
  }));
  const simultaneous = (b: SessionBundle) => {
    const { simultaneousId } = b.session;
    if (simultaneousId === null) return '';
    const pair = bundles.findIndex((x) => x !== b && x.session.simultaneousId === simultaneousId);
    return pair < 0 ? '' : sessionName(pair);
  };

  const sheets: Sheet[] = [
    {
      name: t('io.sheet.sessions'),
      rows: [
        [
          ...heads(
            'out.session',
            'out.date',
            'out.observer',
            'out.protocol',
            'out.version',
            'out.method',
            'out.phase',
            'io.sheet.subjects',
            'out.effective',
            'out.status',
            'out.origin',
            'out.simultaneous',
          ),
          ...context.names,
          t('out.notes'),
        ],
        ...bundles.map((b, i): Cell[] => {
          const { session: s } = b;
          return [
            sessionName(i),
            { at: s.startedAt },
            s.observer,
            s.protocol.name,
            s.protocol.version,
            t(`method.${s.protocol.method.id}`),
            phase(s.phaseId),
            s.subjectIds.map(subject).join('; '),
            seconds(s.effectiveMs),
            t(`out.status.${s.status}`),
            t(`out.origin.${s.origin}`),
            simultaneous(b),
            ...context.read(b, s.variables),
            s.notes,
          ];
        }),
      ],
    },
    { name: t('io.sheet.events'), rows: [head, ...only('event')] },
    { name: t('io.sheet.intervals'), rows: [head, ...only('interval')] },
    {
      name: t('io.sheet.comments'),
      rows: [
        heads('out.session', 'out.start', 'out.comment', 'out.tags'),
        ...bundles.flatMap((b, i) =>
          b.comments.map((c): Cell[] => [
            sessionName(i),
            seconds(c.atMs),
            c.text,
            c.tags.join('; '),
          ]),
        ),
      ],
    },
    {
      name: t('io.sheet.summary'),
      rows: [
        heads('out.protocol', 'out.code', 'out.sessions', ...MEASURES),
        ...datasets.flatMap(({ data, protocol }) =>
          data.codes.map((code): Cell[] => {
            const d = describe(data, code);
            return [protocol.name, code.name, d.sessions, ...measures(d)];
          }),
        ),
      ],
    },
    {
      name: t('io.sheet.bySession'),
      rows: [
        heads('out.session', 'out.date', 'out.phase', 'out.code', ...MEASURES),
        ...bundles.flatMap((b, i) =>
          summarize(b, source.subjects).map((s): Cell[] => [
            sessionName(i),
            { at: b.session.startedAt },
            phase(b.session.phaseId),
            b.session.protocol.codes.find((c) => c.id === s.codeId)?.name ?? '',
            ...measures(s),
          ]),
        ),
      ],
    },
    {
      name: t('io.sheet.transitions'),
      rows: [
        heads(
          'out.protocol',
          'out.from',
          'out.to',
          'out.count',
          'out.expected',
          'out.probability',
          'out.residual',
          'out.p',
        ),
        ...datasets.flatMap(({ data, protocol }) => transitionRows(data, protocol)),
      ],
    },
    {
      name: t('io.sheet.abc'),
      rows: [
        heads('out.protocol', 'out.antecedent', 'out.code', 'out.consequence', 'out.count'),
        ...datasets.flatMap(({ data, protocol }) => abcRows(data, protocol)),
      ],
    },
  ];
  return sheets.filter((s) => s.rows.length > 1);
}
