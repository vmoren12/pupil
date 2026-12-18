import {
  compareObservers,
  meetsCriteria,
  type AgreementOptions,
  type CodeAgreement,
} from '../../analysis/agreement';
import type { SessionBundle } from '../../domain/session';
import { formatNumber, t, tn, type Key } from '../../i18n';
import { BarChart } from '../../ui/charts/BarChart';
import { Figure } from '../../ui/charts/Figure';
import { Matrix } from '../../ui/charts/Matrix';
import { DASH, orDash, percent } from './format';

export const DEFAULT_AGREEMENT: AgreementOptions = {
  toleranceMs: 2000,
  binMs: 10_000,
  offsetMs: 0,
};
export const agreementKey = (a: SessionBundle, b: SessionBundle, o: AgreementOptions) =>
  [a.session.id, b.session.id, o.toleranceMs, o.binMs, o.offsetMs].join('~');

interface Props {
  a: SessionBundle;
  b: SessionBundle;
  options: AgreementOptions;
  expert: boolean;
}

const COLUMNS: { label: Key; pick: (c: CodeAgreement) => number | null; expert?: boolean }[] = [
  { label: 'agreement.total', pick: (c) => c.totalCount },
  { label: 'agreement.interval', pick: (c) => c.intervalByInterval },
  { label: 'agreement.mean', pick: (c) => c.meanCountPerInterval, expert: true },
  { label: 'agreement.exact', pick: (c) => c.exactCountPerInterval, expert: true },
  { label: 'agreement.scored', pick: (c) => c.scored, expert: true },
  { label: 'agreement.unscored', pick: (c) => c.unscored, expert: true },
  { label: 'agreement.duration', pick: (c) => c.totalDuration },
  { label: 'agreement.perOccurrence', pick: (c) => c.meanDurationPerOccurrence, expert: true },
];

export function AgreementFigure({ a, b, options, expert }: Props) {
  const { perCode } = compareObservers(a, b, options);
  const rows = perCode.flatMap((c) => {
    const code = a.session.protocol.codes.find((x) => x.id === c.codeId);
    return code && c.countA + c.countB > 0 ? [{ c, code, ok: meetsCriteria(c) }] : [];
  });
  const failing = rows.filter((r) => r.ok === false);
  const columns = COLUMNS.filter(
    (c) => (expert || !c.expert) && rows.some((r) => c.pick(r.c) !== null),
  );
  const title =
    rows.length === 0
      ? t('agreement.title.none')
      : failing.length === 0
        ? t('agreement.title.good')
        : tn('agreement.title.bad', failing.length);
  const main = (c: CodeAgreement) => c.intervalByInterval ?? c.totalCount;
  const kappa = (v: number) => formatNumber(v, 2);
  return (
    <Figure
      id={`agreement|${agreementKey(a, b, options)}`}
      title={title}
      text={
        failing.length > 0
          ? t('agreement.text.failing', {
              names: failing.map((r) => `«${r.code.name}»`).join(', '),
            })
          : t('agreement.text')
      }
      help={t('agreement.help')}
      table={{
        columns: [
          t('describe.behavior'),
          t('agreement.countA'),
          t('agreement.countB'),
          ...columns.map((c) => t(c.label)),
          t('agreement.kappa'),
          t('agreement.ok'),
        ],
        rows: rows.map(({ c, code, ok }) => [
          code.name,
          formatNumber(c.countA),
          formatNumber(c.countB),
          ...columns.map((col) => orDash(col.pick(c), percent)),
          orDash(c.kappa, kappa),
          ok === null ? DASH : t(ok ? 'common.yes' : 'common.no'),
        ]),
      }}
    >
      {rows.length > 0 && (
        <BarChart
          label={title}
          max={100}
          rows={rows.map(({ c, code, ok }) => ({
            id: code.id,
            label: code.name,
            color: code.color,
            bars: [
              {
                value: main(c),
                text: `${orDash(main(c), percent)}${c.kappa === null ? '' : ` (κ ${kappa(c.kappa)})`}`,
                tone: ok === false ? 'tone-two' : 'tone-accent',
              },
            ],
          }))}
        />
      )}
    </Figure>
  );
}

export function ConfusionFigure({ a, b, options }: Omit<Props, 'expert'>) {
  const { confusion } = compareObservers(a, b, options);
  const { matrix, labels } = confusion;
  const used = labels
    .map((id, i) => ({ id, i, code: a.session.protocol.codes.find((c) => c.id === id) }))
    .filter(({ i }) => matrix[i]?.some((n) => n > 0) || matrix.some((r) => (r[i] ?? 0) > 0));
  if (used.length === 0) return null;
  const top = Math.max(1, ...matrix.flat());
  const title =
    confusion.kappa === null
      ? t('agreement.confusion.title')
      : t('agreement.confusion.title.kappa', { kappa: formatNumber(confusion.kappa, 2) });
  const name = (u: (typeof used)[number]) => u.code?.name ?? t('agreement.nothing');
  return (
    <Figure
      id={`confusion|${agreementKey(a, b, options)}`}
      title={title}
      text={t('agreement.confusion.text', { percent: percent(confusion.agreement ?? 0) })}
      help={t('agreement.confusion.help')}
      table={{
        columns: [t('agreement.a'), ...used.map(name)],
        rows: used.map((r) => [name(r), ...used.map((c) => String(matrix[r.i]?.[c.i] ?? 0))]),
      }}
    >
      <Matrix
        label={title}
        diverging
        rows={used.map((u) => ({
          id: u.id ?? '',
          label: name(u),
          ...(u.code && { color: u.code.color }),
        }))}
        columns={used.map((u) => ({
          id: u.id ?? '',
          label: u.code?.abbreviation ?? t('agreement.nothing'),
        }))}
        cells={used.map((r) =>
          used.map((c) => {
            if (r.id === null && c.id === null) return { text: '', level: null };
            const n = matrix[r.i]?.[c.i] ?? 0;
            return {
              text: String(n),
              // Un to on coincideixen i l'altre on no.
              level: ((r.i === c.i ? 1 : -1) * n) / top,
              strong: r.i === c.i,
              tip: `${t('agreement.a')}: ${name(r)}\n${t('agreement.b')}: ${name(c)}\n${String(n)}`,
            };
          }),
        )}
      />
    </Figure>
  );
}
