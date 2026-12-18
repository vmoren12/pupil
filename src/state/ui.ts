import { create } from 'zustand';
import { DataError, type DataErrorKind } from '../data/store';

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

interface UiState {
  toast: Toast | null;
  /** Desaments en curs. */
  saving: number;
  /** Desaments fallits, per clau, amb la manera de repetir-los. */
  failed: Record<string, { kind: DataErrorKind; retry: () => void }>;
  /** Aplica una versió nova de l'app que ja s'ha descarregat. */
  applyUpdate: (() => void) | null;
}

export const useUi = create<UiState>()(() => ({
  toast: null,
  saving: 0,
  failed: {},
  applyUpdate: null,
}));

let lastToast = 0;
export function showToast(text: string, action?: Toast['action']): number {
  const id = ++lastToast;
  useUi.setState({ toast: { id, text, action } });
  return id;
}
export function dismissToast(id: number): void {
  if (useUi.getState().toast?.id === id) useUi.setState({ toast: null });
}

/**
 * Executa un desament i en fa el seguiment. Si falla, el valor queda en memòria i es pot
 * tornar a provar des de l'avís global, encara que s'hagi canviat de pantalla.
 */
export async function trackSave(key: string, save: () => Promise<unknown>): Promise<boolean> {
  useUi.setState((s) => ({ saving: s.saving + 1 }));
  try {
    await save();
    useUi.setState((s) => ({
      failed: Object.fromEntries(Object.entries(s.failed).filter(([k]) => k !== key)),
    }));
    return true;
  } catch (e) {
    console.error(e);
    const kind = e instanceof DataError ? e.kind : 'unknown';
    const retry = () => void trackSave(key, save);
    useUi.setState((s) => ({ failed: { ...s.failed, [key]: { kind, retry } } }));
    return false;
  } finally {
    useUi.setState((s) => ({ saving: s.saving - 1 }));
  }
}

/** Hi ha canvis que només són en memòria perquè desar-los ha fallat. */
export const hasUnsaved = () => Object.keys(useUi.getState().failed).length > 0;
