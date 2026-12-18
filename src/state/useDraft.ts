import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from '../data/context';
import { clearJournal, repositoryFor, writeJournal } from '../data/journal';
import type { TrashKind } from '../data/store';
import type { Entity } from '../domain/types';
import { trackSave } from './ui';

const DELAY = 300;

export type Patch<T> = Partial<T> | ((current: T) => Partial<T>);

/**
 * Esborrany amb desament automàtic: desa 300 ms després de l'últim canvi i, de seguida, en
 * sortir de la pantalla, canviar d'app o tancar la pestanya.
 */
export function useDraft<T extends Entity>(
  kind: TrashKind,
  initial: T,
): [T, (patch: Patch<T>) => void] {
  const store = useStore();
  const [draft, setDraft] = useState(initial);
  const latest = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timer.current === null) return;
    clearTimeout(timer.current);
    timer.current = null;
    const value = latest.current;
    void trackSave(value.id, async () => {
      await repositoryFor(store, kind).save(value);
      clearJournal(value.id);
    });
  }, [store, kind]);

  const update = useCallback(
    (patch: Patch<T>) => {
      const change = typeof patch === 'function' ? patch(latest.current) : patch;
      latest.current = { ...latest.current, ...change };
      setDraft(latest.current);
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = setTimeout(flush, DELAY);
    },
    [flush],
  );

  useEffect(() => {
    const leave = () => {
      if (timer.current !== null) writeJournal(store, kind, latest.current);
      flush();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') leave();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', leave);
      flush();
    };
  }, [store, kind, flush]);

  return [draft, update];
}
