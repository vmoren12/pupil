import { summarize, type CodeSummary } from '../../analysis/summary';
import { formatClock, modeOf, type SessionBundle } from '../../domain/session';
import type { Id, Subject } from '../../domain/types';
import { formatNumber, t, type Key } from '../../i18n';
import { CodeTile } from '../../ui/layout';

interface Column {
  label: Key;
  value: (s: CodeSummary) => string | null;
}

const number = (n: number | null) => (n === null ? null : formatNumber(n));
const percent = (n: number | null) => (n === null ? null : `${formatNumber(n)} %`);
const clock = (n: number | null) => (n === null ? null : formatClock(n));

const COUNT: Column = { label: 'summary.count', value: (s) => number(s.count) };
const CONTINUOUS: Column[] = [
  COUNT,
  { label: 'summary.rate', value: (s) => number(s.ratePerMinute) },
  { label: 'summary.total', value: (s) => clock(s.totalMs) },
  { label: 'summary.percentTime', value: (s) => percent(s.percentTime) },
  { label: 'summary.mean', value: (s) => clock(s.meanMs) },
  { label: 'summary.median', value: (s) => clock(s.medianMs) },
  { label: 'summary.latency', value: (s) => clock(s.latencyMs) },
];

/** Resum descriptiu per codi. Una columna sense cap valor no s'ensenya. */
export function SummaryTable({
  bundle,
  subjects,
  subjectId,
}: {
  bundle: SessionBundle;
  subjects: Subject[];
  subjectId: Id | null;
}) {
  const { codes, method } = bundle.session.protocol;
  const mode = modeOf(method.id);
  const columns: Column[] =
    mode === 'interval' || mode === 'scan'
      ? [
          { label: 'summary.intervals', value: (s) => number(s.count) },
          { label: 'summary.percentIntervals', value: (s) => percent(s.percentIntervals) },
        ]
      : mode === 'count'
        ? [{ label: 'summary.percentStudents', value: (s) => percent(s.percentIntervals) }]
        : mode === 'rating'
          ? [{ label: 'summary.rating', value: (s) => number(s.rating) }]
          : mode === 'episodes'
            ? [COUNT]
            : CONTINUOUS;
  const rows = summarize(bundle, subjects, subjectId);
  const shown = columns.filter((c) => rows.some((r) => c.value(r) !== null));
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">{t('summary.code')}</th>
            {shown.map((c) => (
              <th key={c.label} scope="col" className="number-cell">
                {t(c.label)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const code = codes.find((c) => c.id === row.codeId);
            return (
              <tr key={row.codeId}>
                <th scope="row">
                  <span className="code-cell">
                    {code && <CodeTile code={code} />}
                    {code?.name}
                  </span>
                </th>
                {shown.map((c) => (
                  <td key={c.label} className="number-cell">
                    {c.value(row) ?? <span className="muted">–</span>}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
