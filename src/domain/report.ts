import type { CaseReport, SessionFilter } from './types';

export const emptyReport = (): CaseReport => ({
  figures: [],
  hidden: [],
  hypotheses: {},
  interpretation: '',
  recommendations: '',
  author: '',
  tables: false,
});

const sameFilter = (a: SessionFilter, b: SessionFilter) =>
  a.subjectId === b.subjectId &&
  a.phaseId === b.phaseId &&
  a.protocolId === b.protocolId &&
  a.context?.variableId === b.context?.variableId &&
  a.context?.value === b.context?.value &&
  [...a.excluded].sort().join() === [...b.excluded].sort().join();

export const includes = (report: CaseReport, id: string, filter: SessionFilter) =>
  report.figures.some((f) => f.id === id && sameFilter(f.filter, filter));

/** Afegeix la figura al final o, si ja hi era amb el mateix filtre, la treu. */
export function toggleFigure(report: CaseReport, id: string, filter: SessionFilter): CaseReport {
  const rest = report.figures.filter((f) => f.id !== id || !sameFilter(f.filter, filter));
  return {
    ...report,
    chosen: true,
    figures: rest.length < report.figures.length ? rest : [...report.figures, { id, filter }],
  };
}
