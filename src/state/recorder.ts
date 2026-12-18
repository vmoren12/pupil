import { createStore, type StoreApi } from 'zustand';
import type { DataStore } from '../data/store';
import { applyChanges, undoChanges, type Change, type SessionBundle } from '../domain/session';
import type { Session } from '../domain/types';
import { trackSave } from './ui';

export interface RecorderState extends SessionBundle {
  /** Accions que es poden desfer, l'última al final. */
  done: { label: string; changes: Change[] }[];
}

export interface Recorder {
  state: StoreApi<RecorderState>;
  /** Aplica els canvis a la pantalla a l'instant i els desa. */
  commit(changes: Change[], label: string): void;
  undo(): void;
  /** Modifica els detalls d'un element sense afegir cap pas per desfer. */
  amend(changes: Change[]): void;
  saveSession(change: (session: Session) => Session): Promise<boolean>;
}

/** `store` null vol dir sessió de prova: tot funciona igual, però no es desa res. */
export function createRecorder(bundle: SessionBundle, store: DataStore | null): Recorder {
  const state = createStore<RecorderState>()(() => ({ ...bundle, done: [] }));
  const { id } = bundle.session;
  let step = 0;

  const write = (changes: Change[]) => {
    state.setState((s) => applyChanges(s, changes));
    if (store && changes.length > 0)
      void trackSave(`${id}-${String(++step)}`, () => store.sessions.apply(id, changes, false));
  };

  return {
    state,
    commit: (changes, label) => {
      if (changes.length === 0) return;
      write(changes);
      state.setState((s) => ({ done: [...s.done.slice(-99), { label, changes }] }));
    },
    undo: () => {
      const last = state.getState().done.at(-1);
      if (!last) return;
      state.setState((s) => ({ done: s.done.slice(0, -1) }));
      write(undoChanges(state.getState(), last.changes));
    },
    amend: write,
    saveSession: async (change) => {
      const session = change(state.getState().session);
      state.setState({ session });
      return store ? trackSave(`${id}-session`, () => store.sessions.save(session)) : true;
    },
  };
}
