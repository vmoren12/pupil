import {
  byContext,
  describe,
  mainMetric,
  type Dataset,
  type Description,
  type Metric,
} from '../../analysis/dataset';
import { sum } from '../../analysis/stats';
import type { Id } from '../../domain/types';
import { formatNumber, t, tn, type Key } from '../../i18n';
import { BarChart } from '../../ui/charts/BarChart';
import { Figure } from '../../ui/charts/Figure';
import { Matrix, type MatrixCell } from '../../ui/charts/Matrix';
import { duration, longDuration, metricText, metricValue, orDash, percent } from './format';

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const ms = (v: number) => duration(v);
const two = (v: number) => formatNumber(v, 2);

interface Column {
  label: Key;
  pick: (d: Description) => number | null;
  format: (v: number) => string;
  expert?: boolean;
}
const COLUMNS: Column[] = [
  { label: 'describe.count', pick: (d) => d.count, format: (v) => formatNumber(v, 0) },
  { label: 'describe.perMinute', pick: (d) => d.ratePerMinute, format: two },
  {
    label: 'describe.perHour',
    pick: (d) => (d.ratePerMinute === null ? null : d.ratePerMinute * 60),
    format: (v) => formatNumber(v, 1),
    expert: true,
  },
  { label: 'describe.total', pick: (d) => d.totalMs, format: ms },
  { label: 'describe.percentTime', pick: (d) => d.percentTime, format: percent },
  { label: 'describe.mean', pick: (d) => d.meanMs, format: ms },
  { label: 'describe.median', pick: (d) => d.medianMs, format: ms, expert: true },
  { label: 'describe.sd', pick: (d) => d.sdMs, format: ms, expert: true },
  { label: 'describe.min', pick: (d) => d.minMs, format: ms, expert: true },
  { label: 'describe.max', pick: (d) => d.maxMs, format: ms, expert: true },
  { label: 'describe.intervals', pick: (d) => d.percentIntervals, format: percent },
  { label: 'describe.rating', pick: (d) => d.rating, format: two },
  { label: 'describe.latency', pick: (d) => d.latencyMs, format: ms },
  { label: 'describe.irt', pick: (d) => d.irtMedianMs, format: ms, expert: true },
  { label: 'describe.intensity', pick: (d) => d.intensity, format: (v) => formatNumber(v, 1) },
];

export const sessionsText = (n: number) => tn('cases.sessions', n);

export function SummaryFigure({ data, expert }: { data: Dataset; expert: boolean }) {
  const rows = data.codes.map((code) => ({ code, d: describe(data, code) }));
  const columns = COLUMNS.filter(
    (c) => (expert || !c.expert) && rows.some(({ d }) => c.pick(d) !== null),
  );
  return (
    <Figure
      id="summary"
      title={t('describe.title', { sessions: sessionsText(data.bundles.length) })}
      text={t('describe.text', {
        time: longDuration(sum(data.bundles.map((b) => b.session.effectiveMs))),
      })}
      help={t('describe.help')}
      table={{
        columns: [t('describe.behavior'), ...columns.map((c) => t(c.label))],
        rows: rows.map(({ code, d }) => [
          code.name,
          ...columns.map((c) => orDash(c.pick(d), c.format)),
        ]),
      }}
    />
  );
}

/** Mesures principals que hi ha entre els codis: els puntuals i els d'estat en tenen de diferents. */
export const barMetrics = (data: Dataset): Metric[] => [
  ...new Set(data.codes.map((c) => mainMetric(data, c))),
];

export function BarsFigure({ data, metric }: { data: Dataset; metric: Metric }) {
  const rows = data.codes
    .filter((c) => mainMetric(data, c) === metric)
    .map((code) => ({ code, value: describe(data, code)[metric] }))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const [first, second] = rows;
  if (!first) return null;
  const sessions = sessionsText(data.bundles.length);
  const title = first.value
    ? t(`bars.title.${metric as 'count'}`, { name: first.code.name })
    : t('bars.title.none');
  const value = metricText(metric, first.value);
  return (
    <Figure
      id={`bars|${metric}`}
      title={title}
      text={
        first.value
          ? second?.value
            ? t('bars.text.next', {
                metric: t(`metric.${metric}`),
                value: metricValue(metric, first.value),
                sessions,
                next: second.code.name,
                other: metricValue(metric, second.value),
              })
            : t('bars.text', {
                metric: t(`metric.${metric}`),
                value: metricValue(metric, first.value),
                sessions,
              })
          : undefined
      }
      help={t('bars.help')}
      table={{
        columns: [t('describe.behavior'), t(`metric.${metric}`)],
        rows: rows.map((r) => [r.code.name, metricValue(metric, r.value)]),
      }}
    >
      <BarChart
        label={`${title}: ${value}`}
        // Una barra sola només es pot comparar amb el total.
        max={rows.length === 1 && metric.startsWith('percent') ? 100 : undefined}
        rows={rows.map(({ code, value: v }) => ({
          id: code.id,
          label: code.name,
          color: code.color,
          bars: [{ value: v, text: metricValue(metric, v) }],
        }))}
      />
    </Figure>
  );
}

/** Variables de sessió amb més d'un valor observat; `phase` si hi ha més d'una fase. */
export function contextOptions(data: Dataset): { value: string; label: string }[] {
  const variables = new Map(
    data.bundles.flatMap((b) =>
      b.session.protocol.variables
        .filter((v) => v.scope === 'session' && v.type !== 'datetime' && v.type !== 'text')
        .map((v) => [v.id, v.name] as const),
    ),
  );
  return [
    ...[...variables].map(([value, label]) => ({ value, label })),
    { value: 'phase', label: t('context.phase') },
  ].filter((o) => byContext(data, o.value).columns.length > 1);
}

export function ContextFigure({ data, variableId }: { data: Dataset; variableId: Id }) {
  const grid = byContext(data, variableId);
  if (grid.columns.length < 2) return null;
  const variable = contextOptions(data).find((o) => o.value === variableId)?.label ?? '';
  const codeOf = (id: Id) => data.codes.find((c) => c.id === id);
  const rows = grid.rows.flatMap((row) => {
    const code = codeOf(row.id);
    const known = row.values.filter((v) => v !== null);
    return code && known.some((v) => v > 0) ? [{ code, values: row.values }] : [];
  });

  // El contrast més marcat, sense comptar conductes que amb prou feines han passat.
  const contrast = rows
    .map(({ code, values }) => {
      const known = values.map((v) => v ?? 0);
      const [high, low] = [Math.max(...known), Math.min(...known)];
      return {
        code,
        high,
        low,
        value: grid.columns[known.indexOf(high)] ?? '',
        least: grid.columns[known.indexOf(low)] ?? '',
        share: high === 0 ? 0 : (high - low) / high,
        times: describe(data, code).count ?? Infinity,
      };
    })
    .filter((c) => c.times >= 10 && c.share >= 0.4)
    .sort((a, b) => b.share - a.share)[0];
  const title = contrast
    ? variableId === 'phase'
      ? t('context.title.phase', { name: contrast.code.name, value: contrast.value })
      : t('context.title', {
          name: contrast.code.name,
          variable: lowerFirst(variable),
          value: contrast.value,
        })
    : t('context.title.flat');
  const metricOf = (code: Dataset['codes'][number]) => mainMetric(data, code);

  const cells = rows.map(({ code, values }) => {
    const top = Math.max(...values.map((v) => v ?? 0));
    return values.map((v, j): MatrixCell => ({
      text: metricValue(metricOf(code), v),
      level: v === null ? null : top === 0 ? 0 : v / top,
      tip: `${code.name}, ${grid.columns[j] ?? ''}\n${metricText(metricOf(code), v)}`,
    }));
  });
  return (
    <Figure
      id={`context|${variableId}`}
      title={title}
      text={
        contrast
          ? t('context.text', {
              high: metricText(metricOf(contrast.code), contrast.high),
              value: contrast.value,
              low: metricValue(metricOf(contrast.code), contrast.low),
              least: contrast.least,
            })
          : t('context.text.flat')
      }
      warning={grid.sessions.some((n) => n === 1) ? t('context.few') : undefined}
      help={t('context.help')}
      table={{
        columns: [
          t('describe.behavior'),
          ...grid.columns.map((c, i) => `${c} (${sessionsText(grid.sessions[i] ?? 0)})`),
        ],
        rows: rows.map(({ code, values }) => [
          code.name,
          ...values.map((v) => metricText(metricOf(code), v)),
        ]),
      }}
    >
      <Matrix
        label={title}
        cellWidth={60}
        rows={rows.map(({ code }) => ({ id: code.id, label: code.name, color: code.color }))}
        columns={grid.columns.map((c) => ({ id: c, label: c }))}
        cells={cells}
      />
    </Figure>
  );
}
