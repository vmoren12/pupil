import { newEntity } from './id';
import type { CalendarDate, Case, CaseUnit, Phase, Subject, SubjectRole } from './types';

/** El número més alt que ja hi ha, més un. */
function nextNumber(existing: string[], pattern: RegExp): string {
  const max = existing.reduce((m, s) => Math.max(m, Number(pattern.exec(s)?.[1] ?? 0)), 0);
  return String(max + 1).padStart(2, '0');
}

export const nextCaseName = (names: string[]) => `Cas ${nextNumber(names, /^Cas (\d+)$/)}`;
export const nextSubjectCode = (codes: string[]) => `A${nextNumber(codes, /^A(\d+)$/)}`;

export function createCase(name: string, unit: CaseUnit, protocolId: string | null): Case {
  return { ...newEntity(), name: name.trim(), unit, objective: '', protocolId, notes: '' };
}

export function createSubject(caseId: string, code: string, role: SubjectRole): Subject {
  return { ...newEntity(), caseId, code, role, course: '', group: '', notes: '' };
}

/** Primer alumne focal; els següents, de comparació. En grups, tots són membres del grup. */
export function nextRole(unit: CaseUnit, existing: Subject[]): SubjectRole {
  if (unit !== 'student') return 'group';
  return existing.some((s) => s.role === 'focal') ? 'comparison' : 'focal';
}

export type PhaseKind = 'baseline' | 'intervention' | 'withdrawal';

/** Segueix el disseny A-B-A-B: A, B, A2, B2, A3… */
export function nextPhase(count: number): { label: string; kind: PhaseKind } {
  const round = Math.floor(count / 2) + 1;
  const suffix = round > 1 ? String(round) : '';
  if (count % 2 === 1) return { label: `B${suffix}`, kind: 'intervention' };
  return { label: `A${suffix}`, kind: count === 0 ? 'baseline' : 'withdrawal' };
}

export function createPhase(caseId: string, label: string, name: string): Phase {
  return { ...newEntity(), caseId, label, name, start: null, end: null, intervention: '' };
}

export function todayLocal(now = new Date()): CalendarDate {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

type Dated = Phase & { start: CalendarDate };
const byStart = (phases: Phase[]): Dated[] =>
  phases.filter((p): p is Dated => p.start !== null).sort((a, b) => a.start.localeCompare(b.start));

/** La fase que conté la data; si n'hi ha més d'una, la que va començar més tard. */
export function currentPhase(phases: Phase[], today: CalendarDate): Phase | undefined {
  return byStart(phases)
    .filter((p) => p.start <= today && (p.end === null || p.end >= today))
    .at(-1);
}

export type PhaseIssue = 'endBeforeStart' | 'overlap';

export function phaseIssues(phases: Phase[]): Map<string, PhaseIssue> {
  const issues = new Map<string, PhaseIssue>();
  let latestEnd = '';
  for (const p of byStart(phases)) {
    if (p.end !== null && p.end < p.start) {
      issues.set(p.id, 'endBeforeStart');
      continue;
    }
    // Una fase sense data de fi s'acaba quan en comença una altra: no és cap encavalcament.
    if (p.start <= latestEnd) issues.set(p.id, 'overlap');
    if (p.end !== null && p.end > latestEnd) latestEnd = p.end;
  }
  return issues;
}

export interface PhaseSpan {
  phase: Dated;
  /** Posició i amplada en tant per u dins de la línia de temps. */
  offset: number;
  width: number;
}

const dayNumber = (d: CalendarDate) => Math.round(Date.parse(`${d}T00:00:00Z`) / 86_400_000);

/** Situa les fases amb data en una línia de temps proporcional. */
export function phaseTimeline(phases: Phase[], today: CalendarDate): PhaseSpan[] {
  const dated = byStart(phases).filter((p) => p.end === null || p.end >= p.start);
  const spans = dated.map((phase, i) => {
    const from = dayNumber(phase.start);
    const next = dated.slice(i + 1).find((p) => p.start > phase.start);
    // L'últim dia d'una fase hi compta sencer.
    const to = phase.end
      ? dayNumber(phase.end) + 1
      : next
        ? dayNumber(next.start)
        : dayNumber(today) + 1;
    return { phase, from, to: Math.max(to, from + 1) };
  });
  const min = Math.min(...spans.map((s) => s.from));
  const total = Math.max(...spans.map((s) => s.to)) - min;
  return spans.map(({ phase, from, to }) => ({
    phase,
    offset: (from - min) / total,
    width: (to - from) / total,
  }));
}
