import {
  describe,
  groupShare,
  mainMetric,
  ratioOf,
  series,
  type Dataset,
} from '../../analysis/dataset';
import { mean, spearman } from '../../analysis/stats';
import { intervalTiming } from '../../domain/session';
import type { BehaviorCode, Id } from '../../domain/types';
import { formatNumber, t } from '../../i18n';
import { BarChart } from '../../ui/charts/BarChart';
import { Figure } from '../../ui/charts/Figure';
import { LineChart } from '../../ui/charts/LineChart';
import { sessionsText } from './descriptive';
import { metricText, metricValue, percent, signed } from './format';

/** Subjectes que surten en alguna de les sessions triades. */
export const observedSubjects = (data: Dataset) =>
  data.subjects.filter((s) => data.bundles.some((b) => b.session.subjectIds.includes(s.id)));

/** El mostreig ha de tenir intervals i mirar més d'un alumne alhora. */
export const hasGroupShare = (data: Dataset) =>
  data.bundles.some(({ session }) => {
    const { method } = session.protocol;
    return (
      intervalTiming(method) !== null &&
      method.id !== 'comparison' &&
      (method.id === 'plaCheck' || session.subjectIds.length > 1)
    );
  });

export function SubjectsFigure({ data, code }: { data: Dataset; code: BehaviorCode }) {
  const metric = mainMetric(data, code);
  const rows = observedSubjects(data)
    .map((s) => {
      const bundles = data.bundles.filter((b) => b.session.subjectIds.includes(s.id));
      return {
        s,
        sessions: bundles.length,
        value: describe(data, code, s.id, bundles)[metric],
      };
    })
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const [first] = rows;
  if (rows.length < 2 || !first) return null;
  const average = mean(rows.flatMap((r) => (r.value === null ? [] : [r.value])));
  const title = first.value
    ? t('group.subjects.title', { subject: first.s.code, name: code.name })
    : t('bars.title.none');
  return (
    <Figure
      id={`group-subjects|${code.id}`}
      title={title}
      text={t('group.subjects.text', {
        value: metricText(metric, first.value),
        mean: metricValue(metric, average),
      })}
      help={t('group.subjects.help')}
      table={{
        columns: [
          t('analysis.subject'),
          t('subject.role'),
          t('phases.sessions'),
          t(`metric.${metric}`),
        ],
        rows: rows.map((r) => [
          r.s.code,
          t(`subject.role.${r.s.role}`),
          String(r.sessions),
          metricValue(metric, r.value),
        ]),
      }}
    >
      <BarChart
        label={title}
        rows={rows.map((r) => ({
          id: r.s.id,
          label: r.s.code,
          bars: [
            {
              value: r.value,
              text: metricValue(metric, r.value),
              tone: r.s.role === 'comparison' ? 'tone-muted' : 'tone-accent',
              tip: `${r.s.code}, ${t(`subject.role.${r.s.role}`)}\n${metricText(metric, r.value)}`,
            },
          ],
        }))}
      />
    </Figure>
  );
}

export function ShareFigure({ data, codeIds }: { data: Dataset; codeIds: Id[] }) {
  const points = groupShare(data, codeIds);
  if (points.length === 0) return null;
  const average = mean(points.map((p) => p.percent)) ?? 0;
  const low = points.reduce((a, b) => (b.percent < a.percent ? b : a));
  const high = points.reduce((a, b) => (b.percent > a.percent ? b : a));
  const title = t('group.share.title', { percent: percent(average) });
  return (
    <Figure
      id={`group-share|${codeIds.join('~')}`}
      title={title}
      text={t('group.share.text', { low: low.minute + 1, high: high.minute + 1 })}
      help={t('group.share.help')}
      table={{
        columns: [t('group.share.minute'), t('group.share.percent')],
        rows: points.map((p) => [String(p.minute + 1), percent(p.percent)]),
      }}
    >
      <LineChart
        label={title}
        axis={t('group.share.percent')}
        format={(v) => percent(v)}
        max={100}
        runs={[
          {
            id: 'grup',
            level: average,
            points: points.map((p) => ({
              value: p.percent,
              x: String(p.minute + 1),
              tip: `${t('group.share.minute')} ${String(p.minute + 1)}: ${percent(p.percent)}`,
            })),
          },
        ]}
      />
    </Figure>
  );
}

interface Pair {
  data: Dataset;
  a: BehaviorCode;
  b: BehaviorCode;
}

export function RatioFigure({ data, a, b }: Pair) {
  const [na, nb] = [describe(data, a).count, describe(data, b).count];
  if (na === null || nb === null) return null;
  const ratio = ratioOf(na, nb);
  const title =
    ratio === null
      ? t('ratio.title.none', { b: b.name })
      : t('ratio.title', { a: a.name, b: b.name, ratio: formatNumber(ratio, 1) });
  return (
    <Figure
      id={`ratio|${a.id}|${b.id}`}
      title={title}
      text={t('ratio.text', { a: na, b: nb, sessions: sessionsText(data.bundles.length) })}
      help={t('ratio.help')}
      table={{
        columns: [t('describe.behavior'), t('describe.count')],
        rows: [
          [a.name, String(na)],
          [b.name, String(nb)],
          [t('ratio.value'), ratio === null ? '–' : formatNumber(ratio, 2)],
        ],
      }}
    >
      <BarChart
        label={title}
        rows={[a, b].map((code, i) => ({
          id: code.id,
          label: code.name,
          color: code.color,
          bars: [{ value: i === 0 ? na : nb, text: String(i === 0 ? na : nb) }],
        }))}
      />
    </Figure>
  );
}

/** Relació entre dues conductes de sessió a sessió. */
export function RelationFigure({ data, a, b }: Pair) {
  const [ma, mb] = [mainMetric(data, a), mainMetric(data, b)];
  const [sa, sb] = [series(data, a, ma), series(data, b, mb)];
  const rows = sa.flatMap((p) => {
    const other = sb.find((q) => q.sessionId === p.sessionId);
    return other ? [{ at: p.at, a: p.value, b: other.value }] : [];
  });
  const rho = spearman(
    rows.map((r) => r.a),
    rows.map((r) => r.b),
  );
  if (rho === null) return null;
  const kind = Math.abs(rho) < 0.3 ? 'none' : rho > 0 ? 'up' : 'down';
  const title = t(`relation.title.${kind}`, { a: a.name, b: b.name });
  return (
    <Figure
      id={`relation|${a.id}|${b.id}`}
      title={title}
      text={t('relation.text', { rho: signed(rho, 2), sessions: sessionsText(rows.length) })}
      help={t('relation.help')}
      table={{
        columns: [t('evolution.session'), a.name, b.name],
        rows: rows.map((r, i) => [String(i + 1), metricText(ma, r.a), metricText(mb, r.b)]),
      }}
    />
  );
}
