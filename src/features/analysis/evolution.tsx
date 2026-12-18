import {
  baselinePairs,
  phaseRuns,
  series,
  timeBands,
  type Dataset,
  type Metric,
  type PhaseRun,
} from '../../analysis/dataset';
import {
  comparePhases,
  designWarnings,
  napSize,
  phaseStats,
  theilSen,
  type Direction,
  type Line,
} from '../../analysis/singleCase';
import { median, sum } from '../../analysis/stats';
import type { BehaviorCode } from '../../domain/types';
import { formatDate, formatNumber, formatShortDay, t, tn } from '../../i18n';
import { Figure } from '../../ui/charts/Figure';
import { LineChart } from '../../ui/charts/LineChart';
import { Matrix } from '../../ui/charts/Matrix';
import { sessionsText } from './descriptive';
import { DASH, metricText, metricValue, orDash, percent, share, signed } from './format';

export interface EvolutionProps {
  data: Dataset;
  code: BehaviorCode;
  metric: Metric;
  direction: Direction;
}

export const expected = (code: BehaviorCode): Direction =>
  code.valence === 'problem' ? 'decrease' : 'increase';

const values = (run: PhaseRun) => run.points.map((p) => p.value);
const phaseName = (run: PhaseRun) =>
  run.phase ? [run.phase.label, run.phase.name].filter(Boolean).join(', ') : t('evolution.noPhase');
const shortName = (run: PhaseRun) => run.phase?.label ?? t('evolution.noPhase');
const slopeText = (metric: Metric, line: Line | null) =>
  line === null ? DASH : `${line.slope > 0 ? '+' : ''}${metricValue(metric, line.slope)}`;

export function EvolutionFigure({ data, code, metric, direction }: EvolutionProps) {
  const points = series(data, code, metric);
  const runs = phaseRuns(points, data.phases);
  const all = points.map((p) => p.value);
  const { name } = code;
  const [pair] = baselinePairs(runs).slice(-1);

  let title = t('evolution.title.few', { name });
  let text = t('evolution.text.few');
  let warning: string | undefined;
  if (pair) {
    const [a, b] = pair.map(values) as [number[], number[]];
    const c = comparePhases(a, b, direction);
    const before = median(a) ?? 0;
    const change = c?.medianChange ?? 0;
    // Un canvi per sota del 10 % de la línia de base no es ven com a canvi.
    const flat = Math.abs(change) <= Math.abs(before) * 0.1;
    title = t(`evolution.title.${flat ? 'same' : change < 0 ? 'down' : 'up'}`, { name });
    text = t('evolution.text.phases', {
      a: metricValue(metric, before),
      b: metricText(metric, median(b)),
      nap: share(c?.nap ?? 0),
      size: t(`evolution.size.${napSize(c?.nap ?? 0)}`),
    });
    const problems = designWarnings(a, b, direction);
    if (problems.length > 0)
      warning = [
        ...problems.map((w) => t(`evolution.warning.${w}`)),
        t('evolution.warning.end'),
      ].join(' ');
  } else if (all.length >= 3) {
    const slope = theilSen(all)?.slope ?? 0;
    const total = Math.abs(slope) * (all.length - 1);
    const flat = total <= Math.abs(median(all) ?? 0) * 0.2;
    title = t(`evolution.title.${flat ? 'trendFlat' : slope < 0 ? 'trendDown' : 'trendUp'}`, {
      name,
    });
    text = `${t('evolution.text.trend', {
      median: metricText(metric, median(all)),
      sessions: sessionsText(all.length),
      slope: slopeText(metric, theilSen(all)),
    })} ${data.phases.length === 0 ? t('evolution.noPhases') : ''}`;
  }

  return (
    <Figure
      id={`evolution|${code.id}|${metric}|${direction}`}
      title={title}
      text={text}
      warning={warning}
      help={t('evolution.help')}
      legend={[
        { name: t('evolution.level'), tone: 'tone-ink', shape: 'line' },
        { name: t('evolution.trend'), tone: '', shape: 'dash' },
      ]}
      table={{
        columns: [t('evolution.session'), t('evolution.phase'), t(`metric.${metric}`)],
        rows: runs.flatMap((r) =>
          r.points.map((p) => [formatDate(p.at), shortName(r), metricValue(metric, p.value)]),
        ),
      }}
    >
      <LineChart
        label={`${title}. ${text}`}
        axis={t(`metric.${metric}`)}
        format={(v) => metricValue(metric, v)}
        runs={runs.map((r, i) => {
          const ys = values(r);
          const trend = theilSen(ys);
          return {
            id: String(i),
            label: r.phase ? phaseName(r) : undefined,
            level: median(ys) ?? undefined,
            trend: trend
              ? [trend.intercept, trend.intercept + trend.slope * (ys.length - 1)]
              : undefined,
            points: r.points.map((p) => ({
              value: p.value,
              x: formatShortDay(p.at),
              tip: `${formatDate(p.at)}\n${metricText(metric, p.value)}`,
            })),
          };
        })}
      />
    </Figure>
  );
}

export function PhasesFigure({ data, code, metric }: EvolutionProps) {
  const runs = phaseRuns(series(data, code, metric), data.phases);
  if (runs.length === 0) return null;
  const value = (v: number) => metricValue(metric, v);
  return (
    <Figure
      id={`phases|${code.id}|${metric}`}
      title={t(runs.length > 1 ? 'phases.title' : 'phases.title.single')}
      text={t('phases.text')}
      help={t('phases.help')}
      table={{
        columns: [
          t('evolution.phase'),
          t('phases.sessions'),
          t('phases.mean'),
          t('evolution.level'),
          t('phases.range'),
          t('phases.slope'),
          t('phases.split'),
          t('phases.stability'),
        ],
        rows: runs.map((r) => {
          const s = phaseStats(values(r));
          return s
            ? [
                phaseName(r),
                String(s.n),
                value(s.mean),
                value(s.median),
                `${value(s.min)} – ${value(s.max)}`,
                slopeText(metric, s.trend),
                slopeText(metric, s.splitMiddle),
                percent(s.stability),
              ]
            : [phaseName(r)];
        }),
      }}
    />
  );
}

export function EffectsFigure({ data, code, metric, direction }: EvolutionProps) {
  const pairs = baselinePairs(phaseRuns(series(data, code, metric), data.phases)).flatMap(
    ([a, b]) => {
      const c = comparePhases(values(a), values(b), direction);
      return c ? [{ name: `${shortName(a)} – ${shortName(b)}`, c }] : [];
    },
  );
  const last = pairs.at(-1);
  if (!last) return null;
  const n2 = (v: number) => formatNumber(v, 2);
  const interval = (c: typeof last.c) => `${n2(c.napLow)} – ${n2(c.napHigh)}`;
  return (
    <Figure
      id={`effects|${code.id}|${metric}|${direction}`}
      title={t(`effects.title.${napSize(last.c.nap)}`)}
      text={t('effects.text', {
        nap: n2(last.c.nap),
        low: n2(last.c.napLow),
        high: n2(last.c.napHigh),
      })}
      help={t('effects.help')}
      table={{
        columns: [
          t('effects.comparison'),
          t('effects.change'),
          t('effects.immediacy'),
          'PND',
          'PEM',
          'NAP',
          t('effects.interval'),
          'Tau-U',
        ],
        rows: pairs.map(({ name, c }) => [
          name,
          `${c.medianChange > 0 ? '+' : ''}${metricValue(metric, c.medianChange)}`,
          `${c.immediacy > 0 ? '+' : ''}${metricValue(metric, c.immediacy)}`,
          percent(c.pnd),
          percent(c.pem),
          n2(c.nap),
          interval(c),
          signed(c.tauU, 2),
        ]),
      }}
    />
  );
}

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60))}:${String(minutes % 60).padStart(2, '0')}`;
const BAND = 30;

export function BandsFigure({ data, code }: Pick<EvolutionProps, 'data' | 'code'>) {
  const grid = timeBands(data, code.id, BAND);
  if (grid.bands.length === 0) return null;
  const top = Math.max(0, ...grid.cells.flat().map((c) => c?.count ?? 0));
  const bands = grid.bands.map((from, i) => {
    const known = (grid.cells[i] ?? []).filter((c) => c !== null);
    const [count, minutes] = [sum(known.map((c) => c.count)), sum(known.map((c) => c.minutes))];
    return { from, count, minutes, rate: minutes < 5 ? 0 : count / minutes };
  });
  const peak = bands.reduce((a, b) => (b.rate > a.rate ? b : a));
  const records = (n: number) => tn('bands.count', n);
  const name = (from: number) => `${clock(from)} – ${clock(from + BAND)}`;
  const title = peak.rate
    ? t('bands.title', { name: code.name, from: clock(peak.from), to: clock(peak.from + BAND) })
    : t('bands.title.none', { name: code.name });
  return (
    <Figure
      id={`bands|${code.id}`}
      title={title}
      text={
        peak.rate
          ? t('bands.text', { count: records(peak.count), minutes: formatNumber(peak.minutes, 0) })
          : undefined
      }
      help={t('bands.help')}
      table={{
        columns: [t('bands.band'), ...grid.days.map(formatDate)],
        rows: grid.bands.map((b, i) => [
          name(b),
          ...(grid.cells[i] ?? []).map((c) => orDash(c?.count ?? null, String)),
        ]),
      }}
    >
      <Matrix
        label={title}
        cellWidth={38}
        rows={grid.bands.map((b) => ({ id: String(b), label: name(b) }))}
        columns={grid.days.map((d) => ({ id: String(d), label: formatShortDay(d) }))}
        cells={grid.cells.map((row, i) =>
          row.map((c, j) =>
            c
              ? {
                  text: String(c.count),
                  level: top === 0 ? 0 : c.count / top,
                  tip: t('bands.tip', {
                    day: formatDate(grid.days[j] ?? 0),
                    band: name(grid.bands[i] ?? 0),
                    count: records(c.count),
                    minutes: c.minutes,
                  }),
                }
              : { text: '', level: null },
          ),
        )}
      />
    </Figure>
  );
}
