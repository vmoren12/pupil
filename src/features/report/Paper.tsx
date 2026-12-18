import type { ReactNode } from 'react';
import { contextValues, observedProtocols, withoutDuplicates } from '../../analysis/dataset';
import { formatClock } from '../../domain/session';
import type { CaseReport } from '../../domain/types';
import { formatDate, formatDay, formatMoment, t } from '../../i18n';
import { FigureContext } from '../../ui/charts/Figure';
import { IconButton, LinkButton } from '../../ui/controls';
import { CodeTile } from '../../ui/layout';
import { longDuration } from '../analysis/format';
import { sessionsText } from '../analysis/descriptive';
import { renderFigure, type CaseData } from '../analysis/registry';
import {
  filterText,
  finishedOf,
  hypothesesOf,
  limitsOf,
  methodFacts,
  moveFigure,
  observedMs,
  type SectionId,
} from './content';

type Figures = CaseReport['figures'];
interface Props {
  source: CaseData;
  report: CaseReport;
  figures: Figures;
  today: number;
  onFigures: (figures: Figures) => void;
}

const Paragraphs = ({ text }: { text: string }) =>
  text
    .split(/\n+/)
    .filter((line) => line.trim() !== '')
    .map((line, i) => <p key={i}>{line}</p>);

function Data({ source }: Props) {
  const { case: c, subjects, phases } = source;
  const finished = finishedOf(source);
  const [first, last] = [finished[0], finished.at(-1)];
  const facts: [string, ReactNode][] = [
    [t('report.case'), c.name || t('case.untitled')],
    [t('report.unit'), t(`unit.${c.unit}`)],
  ];
  if (subjects.length > 0)
    facts.push([
      t('report.subjects'),
      subjects
        .map((s) => {
          const details = [t(`subject.role.${s.role}`).toLowerCase(), s.course, s.group];
          return `${s.code} (${details.filter(Boolean).join(', ')})`;
        })
        .join('; '),
    ]);
  if (first && last) {
    const [start, end] = [first, last].map((b) => formatDate(b.session.startedAt));
    facts.push([
      t('report.period'),
      start === end ? start : t('report.period.range', { start: start ?? '', end: end ?? '' }),
    ]);
  }
  facts.push([
    t('report.observed'),
    t('report.observed.text', {
      time: longDuration(observedMs(source)),
      sessions: sessionsText(withoutDuplicates(finished).length),
    }),
  ]);
  if (c.objective) facts.push([t('report.objective'), c.objective]);
  if (phases.length > 0)
    facts.push([
      t('report.phases'),
      <ul key="phases">
        {phases.map((p) => (
          <li key={p.id}>
            <strong>{[p.label, p.name].filter(Boolean).join(', ')}</strong>
            {p.start &&
              ` (${
                p.end
                  ? t('report.period.range', { start: formatDay(p.start), end: formatDay(p.end) })
                  : t('phase.rangeOpen', { start: formatDay(p.start) })
              })`}
            {p.intervention && `. ${p.intervention}`}
          </li>
        ))}
      </ul>,
    ]);
  return (
    <dl className="facts">
      {facts.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const Protocols = ({ source }: Props) =>
  observedProtocols(withoutDuplicates(finishedOf(source))).map(({ protocol: p, n }) => (
    <div key={p.id}>
      <p>
        <strong>{p.name || t('protocol.untitled')}</strong>
        {` (${t(`method.${p.method.id}`)}, ${sessionsText(n)}). `}
        {methodFacts(p.method)}
      </p>
      {p.description && <p>{p.description}</p>}
    </div>
  ));

function Definitions({ source }: Props) {
  const codes = new Map(
    observedProtocols(finishedOf(source))
      .reverse()
      .flatMap(({ protocol }) => protocol.codes.map((c) => [c.id, c] as const)),
  );
  return (
    <ul className="paper-codes">
      {[...codes.values()].map((c) => (
        <li key={c.id}>
          <CodeTile code={c} />
          <div>
            <p>
              <strong>{c.name}.</strong> {c.definition}
            </p>
            {(['inclusion', 'exclusion'] as const).map(
              (part) =>
                c[part] && (
                  <p key={part} className="paper-small">
                    {t(`code.${part}`)}: {c[part]}
                  </p>
                ),
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Sessions({ source }: Props) {
  const rows = finishedOf(source).map(({ session: s }) => ({
    id: s.id,
    cells: [
      formatMoment(s.startedAt),
      [s.observer || '–', s.simultaneousId !== null && t('report.session.simultaneous')]
        .filter(Boolean)
        .join(', '),
      formatClock(s.effectiveMs),
      source.phases.find((p) => p.id === s.phaseId)?.label ?? '–',
      s.protocol.variables
        .filter((v) => v.scope === 'session')
        .flatMap((v) =>
          contextValues(s.variables[v.id]).map((x) =>
            v.type === 'boolean'
              ? `${v.name}: ${t(x === 'true' ? 'common.yes' : 'common.no').toLowerCase()}`
              : v.type === 'number' || v.type === 'scale'
                ? `${v.name}: ${x}`
                : x,
          ),
        )
        .join(', ') || '–',
    ],
  }));
  return (
    <div className="paper-sessions">
      <table>
        <thead>
          <tr>
            {(['date', 'observer', 'length', 'phase', 'context'] as const).map((c) => (
              <th key={c} scope="col">
                {t(`report.session.${c}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              {r.cells.map((cell, i) => (
                <td key={i}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Results({ source, report, figures, onFigures }: Props) {
  if (figures.length === 0) return <p className="muted">{t('report.figures.none')}</p>;
  return (
    <FigureContext.Provider value={{ report: true, tables: report.tables, included: [] }}>
      {figures.map(({ id, filter }, i) => {
        const note = filterText(source, filter);
        return (
          <div key={`${id}${JSON.stringify(filter)}`} className="report-figure">
            <div className="report-figure-tools screen-only">
              <IconButton
                icon="arrow_upward"
                label={t('report.figure.up')}
                disabled={i === 0}
                onClick={() => {
                  onFigures(moveFigure(figures, i, -1));
                }}
              />
              <IconButton
                icon="arrow_downward"
                label={t('report.figure.down')}
                disabled={i === figures.length - 1}
                onClick={() => {
                  onFigures(moveFigure(figures, i, 1));
                }}
              />
              <IconButton
                icon="close"
                label={t('report.figure.remove')}
                onClick={() => {
                  onFigures(figures.filter((_, j) => j !== i));
                }}
              />
            </div>
            {renderFigure(id, source, filter) ?? (
              <p className="muted screen-only">{t('report.figures.missing')}</p>
            )}
            {note && <p className="paper-small">{note}</p>}
          </div>
        );
      })}
    </FigureContext.Provider>
  );
}

const Hypotheses = ({ source }: Props) =>
  hypothesesOf(source).map((h) => (
    <div key={h.key} className="paper-hypothesis">
      <p>{h.text}</p>
      <p className="paper-small">
        {h.name}. {h.evidence}.
      </p>
      <div className="screen-only">
        {!h.reviewed && <p className="hint">{t('report.hypothesis.auto')}</p>}
        <LinkButton variant="quiet" icon="edit" to={`/analisi?cas=${source.case.id}&vista=abc`}>
          {t('report.hypothesis.edit')}
        </LinkButton>
      </div>
    </div>
  ));

const CONTENT: Record<SectionId, (props: Props) => ReactNode> = {
  data: Data,
  method: Protocols,
  definitions: Definitions,
  sessions: Sessions,
  results: Results,
  hypothesis: Hypotheses,
  interpretation: ({ report }) => <Paragraphs text={report.interpretation} />,
  recommendations: ({ report }) => <Paragraphs text={report.recommendations} />,
  limits: ({ source }) => (
    <ul className="paper-list">
      {limitsOf(source).map((text) => (
        <li key={text}>{text}</li>
      ))}
    </ul>
  ),
};

/** El full tal com s'imprimirà: sempre clar, encara que l'app sigui en mode fosc. */
export function Paper({ sections, ...props }: Props & { sections: SectionId[] }) {
  const { source, report, today } = props;
  return (
    <article className="paper" data-theme="light">
      <header>
        <h2 className="paper-title">{t('report.heading')}</h2>
        <p className="paper-case">{source.case.name || t('case.untitled')}</p>
        <p className="paper-small">
          {[report.author && t('report.signed', { author: report.author }), formatDate(today)]
            .filter(Boolean)
            .join(', ')}
        </p>
        <p className="paper-notice">{t('report.confidential')}</p>
      </header>
      {sections.map((id) => {
        const Content = CONTENT[id];
        return (
          <section key={id} data-section={id} aria-label={t(`report.section.${id}`)}>
            <h2>{t(`report.section.${id}`)}</h2>
            <Content {...props} />
          </section>
        );
      })}
    </article>
  );
}
