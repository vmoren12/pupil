import type { Case, Id, Phase, Session, Subject } from '../domain/types';
import type { Snapshot } from './store';

/** Casos que porta un fitxer exportat de PUPIL. */
export const casesIn = (data: Snapshot) => (data.cases ?? []) as Case[];

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Posa dins d'un cas que ja hi ha en aquest dispositiu les sessions d'un cas que ve d'un altre,
 * fet a part (amb un altre identificador). Els alumnes es reconeixen pel codi, i les fases, per
 * l'etiqueta i el nom; el que no hi és, s'hi afegeix. El cas del fitxer no s'importa.
 */
export function intoCase(
  data: Snapshot,
  fromCaseId: Id,
  target: { caseId: Id; subjects: Subject[]; phases: Phase[] },
): Snapshot {
  const subjectIds = new Map<Id, Id>();
  const newSubjects: Subject[] = [];
  for (const s of (data.subjects ?? []) as Subject[]) {
    if (s.caseId !== fromCaseId) continue;
    const match = target.subjects.find((t) => t.deletedAt === null && same(t.code, s.code));
    if (match) subjectIds.set(s.id, match.id);
    else newSubjects.push({ ...s, caseId: target.caseId });
  }
  const phaseIds = new Map<Id, Id>();
  const newPhases: Phase[] = [];
  for (const p of (data.phases ?? []) as Phase[]) {
    if (p.caseId !== fromCaseId) continue;
    const match = target.phases.find(
      (t) => t.deletedAt === null && same(t.label, p.label) && same(t.name, p.name),
    );
    if (match) phaseIds.set(p.id, match.id);
    else newPhases.push({ ...p, caseId: target.caseId });
  }
  const subject = (id: Id | null) => (id === null ? null : (subjectIds.get(id) ?? id));
  const withSubject = <T extends { subjectId: Id | null }>(row: T): T => ({
    ...row,
    subjectId: subject(row.subjectId),
  });
  const mapRow = (row: unknown) =>
    row && typeof row === 'object' && 'subjectId' in row
      ? withSubject(row as { subjectId: Id | null })
      : row;

  const sessions = ((data.sessions ?? []) as Session[])
    .filter((s) => s.caseId === fromCaseId)
    .map((s) => ({
      ...s,
      caseId: target.caseId,
      subjectIds: s.subjectIds.map((id) => subjectIds.get(id) ?? id),
      phaseId: s.phaseId === null ? null : (phaseIds.get(s.phaseId) ?? s.phaseId),
    }));
  const ids = new Set(sessions.map((s) => s.id));
  type Child = { id: Id; sessionId: Id; subjectId?: Id | null };
  const children = (table: string) =>
    ((data[table] ?? []) as Child[]).filter((r) => ids.has(r.sessionId));

  return {
    protocols: data.protocols ?? [],
    subjects: newSubjects,
    phases: newPhases,
    sessions,
    events: children('events').map((e) => withSubject(e as Child & { subjectId: Id | null })),
    intervals: children('intervals').map((i) => withSubject(i as Child & { subjectId: Id | null })),
    comments: children('comments'),
    // L'historial guarda còpies dels registres: també hi han de dir el mateix alumne.
    history: children('history').map((h) => {
      const entry = h as Child & { changes?: { before: unknown; after: unknown }[] };
      return {
        ...entry,
        changes: (entry.changes ?? []).map((c) => ({
          ...c,
          before: mapRow(c.before),
          after: mapRow(c.after),
        })),
      };
    }),
  };
}
