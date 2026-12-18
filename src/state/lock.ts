import { useEffect } from 'react';
import type { DataStore } from '../data/store';
import { now } from './clock';
import { usePreferences } from './preferences';
import { hasUnsaved } from './ui';

const CHECK_MS = 10_000;
/** Durant un registre es pot estar molta estona sense tocar res: no s'ha de blocar. */
const RECORDING = /^#\/(registre|provar)\//;

/** Les altres pestanyes obertes han de tornar a començar: no tenen la clau nova. */
const channel =
  typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('pupil-bloqueig');
channel?.addEventListener('message', () => {
  window.location.reload();
});
export const restartOtherTabs = () => channel?.postMessage('reinicia');

/** Blocar és tornar a començar: és la manera segura que no quedi res a la memòria. */
export function lockNow(): void {
  restartOtherTabs();
  window.location.reload();
}

/** Bloca l'app quan fa estona que ningú no hi toca. */
export function useAutoLock(store: DataStore): void {
  const minutes = usePreferences((s) => s.lockMinutes);
  useEffect(() => {
    if (minutes === 0) return;
    let last = now();
    const touch = () => {
      last = now();
    };
    const check = async () => {
      if (now() - last < minutes * 60_000) return;
      if (RECORDING.test(window.location.hash)) {
        touch();
        return;
      }
      if (!hasUnsaved() && (await store.lock.isEnabled())) window.location.reload();
    };
    const onCheck = () => void check().catch(console.error);
    const onVisible = () => {
      if (document.visibilityState === 'visible') onCheck();
    };
    const timer = setInterval(onCheck, CHECK_MS);
    const events = ['pointerdown', 'keydown', 'wheel'] as const;
    for (const e of events) window.addEventListener(e, touch, { passive: true });
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      for (const e of events) window.removeEventListener(e, touch);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [minutes, store]);
}
