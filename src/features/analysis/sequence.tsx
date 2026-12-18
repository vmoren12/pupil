import { describe, sequencesOf, type Dataset } from '../../analysis/dataset';
import {
  analyzeSequences,
  frequentChains,
  stationary,
  type Cell,
  type SequenceOptions,
  type SequenceTable,
} from '../../analysis/sequential';
import { max } from '../../analysis/stats';
import { formatNumber, t, type Key } from '../../i18n';
import { BarChart } from '../../ui/charts/BarChart';
import { Figure } from '../../ui/charts/Figure';
import { Matrix, type MatrixCell } from '../../ui/charts/Matrix';
import { StateDiagram, type StateEdge } from '../../ui/charts/StateDiagram';
import { DASH, duration, orDash, share, signed } from './format';

export const SHOWN = ['z', 'probability', 'observed', 'expected', 'q'] as const;
export type Shown = (typeof SHOWN)[number];
const SIGNIFICANT = 0.05;
const ENOUGH = 30;

export const DEFAULT_SEQUENCE: SequenceOptions = {
  lag: 1,
  excludeSelf: true,
  maxGapMs: null,
  correction: 'bh',
};
/** Opcions dins de l'identificador de la figura, perquè l'informe la refaci igual. */
export const sequenceKey = (o: SequenceOptions) =>
  [o.lag, o.excludeSelf ? 1 : 0, o.maxGapMs ?? 0, o.correction].join('-');
export function parseSequenceKey(key: string): SequenceOptions {
  const [lag, self, gap, correction] = key.split('-');
  return {
    lag: Number(lag) || 1,
    excludeSelf: self !== '0',
    maxGapMs: Number(gap) || null,
    correction: correction === 'bonferroni' ? 'bonferroni' : 'bh',
  };
}

const pText = (p: number | null) =>
  p === null ? DASH : p < 0.001 ? `< ${formatNumber(0.001, 3)}` : formatNumber(p, 3);

/** Només els codis que surten en alguna transició; els altres omplirien la taula de zeros. */
const activeCodes = (data: Dataset, table: SequenceTable) =>
  data.codes
    .map((code, i) => ({ code, i }))
    .filter(({ i }) => (table.rows[i] ?? 0) + (table.columns[i] ?? 0) > 0);

export const runSequence = (data: Dataset, options: SequenceOptions) =>
  analyzeSequences(sequencesOf(data), data.codes.length, options);

interface Props {
  data: Dataset;
  options: SequenceOptions;
  table: SequenceTable;
}

function cellText(cell: Cell | undefined, shown: Shown): string {
  const value = cell?.[shown] ?? null;
  if (value === null) return DASH;
  switch (shown) {
    case 'probability':
      return share(value);
    case 'observed':
      return String(value);
    case 'expected':
      return formatNumber(value, 1);
    case 'z':
      return signed(value, 1);
    case 'q':
      return signed(value, 2);
  }
}

export function MatrixFigure({ data, options, table, shown }: Props & { shown: Shown }) {
  const active = activeCodes(data, table);
  const pairs = active.flatMap((a) =>
    active.flatMap((b) => {
      const cell = table.cells[a.i]?.[b.i];
      return cell ? [{ a, b, cell }] : [];
    }),
  );
  const best = pairs
    .filter(({ cell }) => (cell.z ?? 0) > 0 && (cell.p ?? 1) < SIGNIFICANT)
    .sort((x, y) => (y.cell.z ?? 0) - (x.cell.z ?? 0))[0];
  const peak = max(pairs.map(({ cell }) => cell[shown] ?? 0)) ?? 1;
  const diverging = shown === 'z' || shown === 'q';
  const level = (cell: Cell | undefined) => {
    const value = cell?.[shown] ?? null;
    if (value === null) return null;
    if (shown === 'q') return value;
    // A partir d'un residu de 4 el color ja no puja: així la resta de la taula es continua veient.
    if (shown === 'z') return Math.max(-1, Math.min(1, value / 4));
    return peak === 0 ? 0 : value / peak;
  };
  const warnings = [
    table.total < ENOUGH ? t('sequence.warning.few', { total: table.total }) : '',
    table.sparse > 0 ? t('sequence.warning.sparse', { n: table.sparse }) : '',
  ].filter(Boolean);
  const title = best
    ? t('sequence.matrix.title', { from: best.a.code.name, to: best.b.code.name })
    : t('sequence.matrix.title.none');
  const z2 = (v: number) => signed(v, 2);

  return (
    <Figure
      id={`seq-matrix|${sequenceKey(options)}|${shown}`}
      title={title}
      text={
        best
          ? t('sequence.matrix.text', {
              observed: best.cell.observed,
              expected: formatNumber(best.cell.expected, 1),
              z: z2(best.cell.z ?? 0),
              p: pText(best.cell.p),
            })
          : t('sequence.matrix.text.none', { total: table.total })
      }
      warning={warnings.join(' ') || undefined}
      help={t('sequence.matrix.help')}
      {...(diverging && {
        legend: [
          { name: t('sequence.more'), tone: 'tone-one' },
          { name: t('sequence.lessThan'), tone: 'tone-two' },
        ],
      })}
      table={{
        columns: [
          `${t('sequence.from')} / ${t('sequence.to')}`,
          t('sequence.show.observed'),
          t('sequence.show.expected'),
          t('sequence.show.probability'),
          t('sequence.show.z'),
          'p',
          t('sequence.show.q'),
        ],
        rows: pairs
          .filter(({ cell }) => cell.z !== null || cell.observed > 0)
          .map(({ a, b, cell }) => [
            `${a.code.name} / ${b.code.name}`,
            String(cell.observed),
            formatNumber(cell.expected, 1),
            orDash(cell.probability, share),
            orDash(cell.z, z2),
            pText(cell.p),
            orDash(cell.q, z2),
          ]),
      }}
    >
      <Matrix
        label={title}
        diverging={diverging}
        rows={active.map(({ code }) => ({ id: code.id, label: code.name, color: code.color }))}
        columns={active.map(({ code }) => ({ id: code.id, label: code.abbreviation }))}
        cells={active.map((a) =>
          active.map((b): MatrixCell => {
            const cell = table.cells[a.i]?.[b.i];
            return {
              text: cellText(cell, shown),
              level: level(cell),
              strong: (cell?.p ?? 1) < SIGNIFICANT,
              tip: t('sequence.matrix.tip', {
                from: a.code.name,
                to: b.code.name,
                observed: cell?.observed ?? 0,
                expected: formatNumber(cell?.expected ?? 0, 1),
                z: orDash(cell?.z ?? null, z2),
                p: pText(cell?.p ?? null),
                probability: orDash(cell?.probability ?? null, share),
              }),
            };
          }),
        )}
      />
    </Figure>
  );
}

const TONES: Record<StateEdge['tone'], Key> = {
  one: 'sequence.more',
  two: 'sequence.lessThan',
  muted: 'sequence.notSignificant',
};

export function DiagramFigure({ data, options, table, all }: Props & { all: boolean }) {
  const active = activeCodes(data, table);
  const edges = active.flatMap((a) =>
    active.flatMap((b): (StateEdge & { label: string; count: number })[] => {
      const cell = table.cells[a.i]?.[b.i];
      if (!cell?.observed || cell.probability === null) return [];
      const significant = (cell.p ?? 1) < SIGNIFICANT;
      if (!significant && !all) return [];
      const percent = share(cell.probability);
      return [
        {
          from: a.i,
          to: b.i,
          weight: cell.probability,
          text: percent,
          label: `${a.code.name} / ${b.code.name}`,
          count: cell.observed,
          tip: t('sequence.diagram.tip', {
            from: a.code.name,
            to: b.code.name,
            percent,
            count: cell.observed,
          }),
          tone: !significant ? 'muted' : (cell.z ?? 0) > 0 ? 'one' : 'two',
        },
      ];
    }),
  );
  const title = t(edges.length > 0 ? 'sequence.diagram.title' : 'sequence.diagram.title.none');
  const tones = (['one', 'two', 'muted'] as const).filter((x) => edges.some((e) => e.tone === x));
  return (
    <Figure
      id={`seq-diagram|${sequenceKey(options)}|${all ? '1' : '0'}`}
      title={title}
      text={t('sequence.diagram.text')}
      help={t('sequence.diagram.help')}
      legend={tones.map((tone) => ({ name: t(TONES[tone]), tone: `tone-${tone}` }))}
      table={{
        columns: [
          `${t('sequence.from')} / ${t('sequence.to')}`,
          t('sequence.show.probability'),
          t('sequence.show.observed'),
        ],
        rows: edges.map((e) => [e.label, e.text, String(e.count)]),
      }}
    >
      <StateDiagram
        label={title}
        nodes={active.map(({ code, i }) => ({
          id: i,
          short: code.abbreviation,
          name: code.name,
          color: code.color,
        }))}
        edges={edges}
      />
    </Figure>
  );
}

export function ChainsFigure({ data, options }: Omit<Props, 'table'>) {
  const chains = frequentChains(sequencesOf(data), options.excludeSelf);
  const name = (codes: number[]) => codes.map((i) => data.codes[i]?.name ?? '').join(', ');
  const [first] = chains;
  const title = first
    ? t('sequence.chains.title', { chain: name(first.codes) })
    : t('sequence.chains.title.none');
  return (
    <Figure
      id={`seq-chains|${sequenceKey(options)}`}
      title={title}
      text={first ? t('sequence.chains.text', { n: first.count }) : undefined}
      help={t('sequence.chains.help')}
      table={{
        columns: [t('sequence.chains.chain'), t('describe.count')],
        rows: chains.map((c) => [name(c.codes), String(c.count)]),
      }}
    >
      {first && (
        <BarChart
          label={title}
          rows={chains.map((c) => ({
            id: c.codes.join('-'),
            label: name(c.codes),
            bars: [{ value: c.count, text: String(c.count) }],
          }))}
        />
      )}
    </Figure>
  );
}

export function StationaryFigure({ data, options, table }: Props) {
  const pi = stationary(table);
  const rows = activeCodes(data, table)
    .map(({ code, i }) => ({ code, value: pi[i] ?? 0, dwell: describe(data, code).meanMs }))
    .sort((a, b) => b.value - a.value);
  const [first] = rows;
  if (!first) return null;
  const title = t('sequence.stationary.title', {
    name: first.code.name,
    percent: share(first.value),
  });
  return (
    <Figure
      id={`seq-stationary|${sequenceKey(options)}`}
      title={title}
      text={t('sequence.stationary.text')}
      help={t('sequence.stationary.help')}
      table={{
        columns: [
          t('describe.behavior'),
          t('sequence.stationary.share'),
          t('sequence.stationary.dwell'),
        ],
        rows: rows.map((r) => [r.code.name, share(r.value), orDash(r.dwell, duration)]),
      }}
    >
      <BarChart
        label={title}
        rows={rows.map((r) => ({
          id: r.code.id,
          label: r.code.name,
          color: r.code.color,
          bars: [{ value: r.value, text: share(r.value) }],
        }))}
      />
    </Figure>
  );
}
