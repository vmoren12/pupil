import {
  mainMetric,
  NO_FILTER,
  observedProtocols,
  withoutDuplicates,
  type Dataset,
} from '../../analysis/dataset';
import { sum } from '../../analysis/stats';
import type { CaseReport, Method, SessionFilter } from '../../domain/types';
import { t, tn } from '../../i18n';
import { barMetrics } from '../analysis/descriptive';
import { expected } from '../analysis/evolution';
import { abcData, behaviorKey, proposeHypothesis } from '../analysis/functional';
import { hasGroupShare, observedSubjects } from '../analysis/group';
import { datasetOf, type CaseData } from '../analysis/registry';
import { targetCode } from '../analysis/target';

export const SECTIONS = [
  'data',
  'method',
  'definitions',
  'sessions',
  'results',
  'hypothesis',
  'interpretation',
  'recommendations',
  'limits',
] as const;
export type SectionId = (typeof SECTIONS)[number];
type Figures = CaseReport['figures'];

export const finishedOf = (source: CaseData) =>
  source.bundles
    .filter((b) => b.session.status !== 'running')
    .sort((a, b) => a.session.startedAt - b.session.startedAt);

const perProtocol = (source: CaseData): { data: Dataset; filter: SessionFilter }[] =>
  observedProtocols(finishedOf(source)).map(({ protocol }) => {
    const filter = { ...NO_FILTER, protocolId: protocol.id };
    return { filter, data: datasetOf(source, filter) };
  });

/** El que gairebé sempre interessa: què passa més, com evoluciona i què hi ha abans i després. */
export function defaultFigures(source: CaseData): Figures {
  return perProtocol(source).flatMap(({ data, filter }) => {
    const ids: string[] = barMetrics(data).map((m) => `bars|${m}`);
    const target = targetCode(data);
    if (target && data.bundles.length > 1)
      ids.push(`evolution|${target.id}|${mainMetric(data, target)}|${expected(target)}`);
    const [behavior] = abcData(data).behaviors;
    if (behavior)
      ids.push(
        `abc-antecedent|${behaviorKey(behavior.id)}`,
        `abc-consequence|${behaviorKey(behavior.id)}`,
      );
    if (target && observedSubjects(data).length > 1) ids.push(`group-subjects|${target.id}`);
    const good = data.codes.filter((c) => c.valence === 'alternative');
    if (hasGroupShare(data) && good.length > 0)
      ids.push(`group-share|${good.map((c) => c.id).join('~')}`);
    return ids.map((id) => ({ id, filter }));
  });
}

export interface Hypothesis {
  key: string;
  name: string;
  text: string;
  evidence: string;
  /** La persona l'ha escrita o retocada. */
  reviewed: boolean;
}

/** Les que s'han escrit i, si no n'hi ha cap, la proposada per a la conducta amb més episodis. */
export function hypothesesOf(source: CaseData): Hypothesis[] {
  const written = source.case.report?.hypotheses ?? {};
  const all = perProtocol(source).flatMap(({ data }) => {
    const abc = abcData(data);
    return abc.behaviors.flatMap((behavior): Hypothesis[] => {
      const key = behaviorKey(behavior.id);
      const proposal = proposeHypothesis({ abc, behavior });
      const text = written[key] ?? proposal.text;
      return text
        ? [{ key, name: behavior.name, text, evidence: proposal.label, reviewed: key in written }]
        : [];
    });
  });
  const reviewed = all.filter((h) => h.reviewed);
  return reviewed.length > 0 ? reviewed : all.slice(0, 1);
}

export function methodFacts({ id, params }: Method): string {
  const facts: string[] = [];
  if ('sessionMinutes' in params && params.sessionMinutes !== null)
    facts.push(t('report.method.planned', { n: params.sessionMinutes }));
  if ('intervalSeconds' in params)
    facts.push(t('report.method.interval', { n: params.intervalSeconds }));
  if ('turnMinutes' in params) facts.push(t('report.method.turn', { n: params.turnMinutes }));
  if ('studentsPresent' in params)
    facts.push(t('report.method.present', { n: params.studentsPresent }));
  return [t(`method.${id}.what`), ...facts].join(' ');
}

/** Avisos que es dedueixen de les dades, perquè ningú no en tregui més del que diuen. */
export function limitsOf(source: CaseData): string[] {
  const bundles = withoutDuplicates(finishedOf(source));
  const perPhase = source.phases
    .map((p) => bundles.filter((b) => b.session.phaseId === p.id).length)
    .filter((n) => n > 0);
  const methods = [...new Set(bundles.map((b) => b.session.protocol.method.id))];
  return [
    t('report.limit.descriptive'),
    ...methods.map((m) =>
      t('report.limit.method', { method: t(`method.${m}`), text: t(`method.${m}.read`) }),
    ),
    ...(hypothesesOf(source).length > 0 ? [t('report.limit.hypothesis')] : []),
    ...(bundles.length < 3 || perPhase.some((n) => n < 3) ? [t('report.limit.fewSessions')] : []),
    ...(source.bundles.some((b) => b.session.simultaneousId !== null)
      ? []
      : [t('report.limit.noAgreement')]),
  ];
}

export const observedMs = (source: CaseData) =>
  sum(withoutDuplicates(finishedOf(source)).map((b) => b.session.effectiveMs));

/** Filtres d'una figura amb paraules, o null si hi compten totes les sessions. */
export function filterText(source: CaseData, filter: SessionFilter): string | null {
  const parts: string[] = [];
  const subject = source.subjects.find((s) => s.id === filter.subjectId);
  if (subject) parts.push(t('subject.item', { code: subject.code }).toLowerCase());
  const phase = source.phases.find((p) => p.id === filter.phaseId);
  if (phase) parts.push(t('phase.item', { label: phase.label }).toLowerCase());
  if (filter.context) {
    const { variableId, value } = filter.context;
    const variable = source.bundles
      .flatMap((b) => b.session.protocol.variables)
      .find((v) => v.id === variableId);
    const text =
      variable?.type === 'boolean' ? t(value === 'true' ? 'common.yes' : 'common.no') : value;
    parts.push(`${variable?.name ?? t('analysis.context')} «${text}»`);
  }
  if (filter.excluded.length > 0) parts.push(tn('report.filter.excluded', filter.excluded.length));
  return parts.length === 0 ? null : t('report.filter', { filters: parts.join(', ') });
}

/** Mou una figura una posició i n'esborra cap. */
export function moveFigure(figures: Figures, at: number, step: -1 | 1): Figures {
  const next = [...figures];
  const [moved] = next.splice(at, 1);
  if (moved) next.splice(at + step, 0, moved);
  return next;
}
