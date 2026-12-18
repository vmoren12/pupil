import {
  closeOpenStates,
  createSession,
  effectiveAt,
  fillComparison,
  fillIntervals,
  modeOf,
  reopen,
  type SessionBundle,
} from '../../domain/session';
import { createSubject } from '../../domain/case';
import type { Id, MethodId, Protocol, Subject } from '../../domain/types';
import type { DataStore } from '../../data/store';
import { beat, now } from '../../state/clock';
import type { Recorder } from '../../state/recorder';
import { trackSave } from '../../state/ui';

/** Tanca la sessió a l'hora donada: estats oberts, intervals sense marcar i durada. */
export function finishSession(
  recorder: Recorder,
  subjects: Subject[],
  at: number,
): Promise<boolean> {
  const state = recorder.state.getState();
  const ms = effectiveAt(state.session, at);
  recorder.amend([
    ...closeOpenStates(state, ms),
    ...fillIntervals(state, ms),
    ...fillComparison(state, subjects, ms),
  ]);
  return recorder.saveSession((s) => ({ ...s, endedAt: at, effectiveMs: ms, status: 'closed' }));
}

/** Torna a obrir una sessió tancada, tal com és ara a la base de dades. */
export function continueSession(store: DataStore, id: Id): Promise<boolean> {
  return trackSave(`${id}-session`, async () => {
    const session = await store.sessions.get(id);
    if (!session) return;
    beat(id);
    await store.sessions.save(reopen(session, now()));
  });
}

/** Alumnes que se solen observar alhora amb cada mètode. */
export function usualSubjects(method: MethodId): number {
  if (method === 'comparison') return 2;
  if (method === 'scan' || method === 'focalRotation') return 5;
  return modeOf(method) === 'count' ? 0 : 1;
}

/** Sessió de prova amb alumnes ficticis. No arriba mai a la base de dades. */
export function trialBundle(
  protocol: Protocol,
  at: number,
): { bundle: SessionBundle; subjects: Subject[] } {
  const subjects = Array.from({ length: usualSubjects(protocol.method.id) }, (_, i) =>
    createSubject('', `A0${String(i + 1)}`, i === 0 ? 'focal' : 'comparison'),
  );
  const session = createSession(
    protocol,
    {
      caseId: '',
      phaseId: null,
      observer: '',
      subjectIds: subjects.map((s) => s.id),
      variables: {},
    },
    at,
  );
  return { bundle: { session, events: [], intervals: [], comments: [] }, subjects };
}
