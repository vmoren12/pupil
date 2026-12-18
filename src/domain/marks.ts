import { intervalTiming, modeOf, type SessionBundle } from './session';
import type { Id, Subject } from './types';

export interface Mark {
  id: string;
  name: string;
  color: string;
  start: number;
  /** null en un esdeveniment puntual. */
  end: number | null;
  /** Alçada relativa, de 0 a 1, quan la marca representa una quantitat. */
  level?: number;
  /** Les marques d'interval no es poden arrossegar: el temps el fixa el mètode. */
  fixed?: boolean;
}
export interface EtogramRow {
  id: string;
  name: string;
  color?: string;
  marks: Mark[];
}

/**
 * Files de l'etograma segons el mètode: una per codi o, en escombrat, una per subjecte.
 * `openEnd` és on arriben els estats que encara són oberts.
 */
export function etogramRows(
  { session, events, intervals }: SessionBundle,
  subjects: Subject[],
  openEnd: number,
  subjectId: Id | null = null,
): EtogramRow[] {
  const { codes, method } = session.protocol;
  const mode = modeOf(method.id);
  const timing = intervalTiming(method);
  const mine = (x: { subjectId: Id | null }) => subjectId === null || x.subjectId === subjectId;

  if (timing) {
    const slot = (index: number) => ({
      start: index * timing.cycleMs,
      end: index * timing.cycleMs + timing.observeMs,
      fixed: true,
    });
    const valid = intervals.filter((r) => !r.discarded && mine(r));
    if (mode === 'scan') {
      const byId = new Map(codes.map((c) => [c.id, c]));
      return subjects
        .filter((s) => subjectId === null || s.id === subjectId)
        .map((s) => ({
          id: s.id,
          name: s.code,
          marks: valid
            .filter((r) => r.subjectId === s.id)
            .flatMap((r) =>
              r.codeIds.flatMap((codeId) => {
                const code = byId.get(codeId);
                return code
                  ? [{ id: r.id, name: code.name, color: code.color, ...slot(r.index) }]
                  : [];
              }),
            ),
        }));
    }
    const present = method.id === 'plaCheck' ? method.params.studentsPresent : 0;
    return codes.map((code) => ({
      id: code.id,
      name: code.name,
      color: code.color,
      marks: valid.flatMap((r): Mark[] => {
        const mark = { id: r.id, name: code.name, color: code.color, ...slot(r.index) };
        if (mode !== 'count') return r.codeIds.includes(code.id) ? [mark] : [];
        const n = r.counts[code.id] ?? 0;
        return n > 0 && present > 0 ? [{ ...mark, level: Math.min(1, n / present) }] : [];
      }),
    }));
  }

  return codes.map((code) => ({
    id: code.id,
    name: code.name,
    color: code.color,
    marks: events
      .filter((e) => e.codeId === code.id && mine(e))
      .map((e) => ({
        id: e.id,
        name: code.name,
        color: code.color,
        start: e.startMs,
        end: code.kind === 'point' ? null : (e.endMs ?? Math.max(openEnd, e.startMs)),
      })),
  }));
}
