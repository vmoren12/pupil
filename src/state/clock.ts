import { useEffect, useState } from 'react';

/**
 * Hora absoluta que avança amb `performance.now()`: si el sistema corregeix l'hora a mitja
 * sessió, el cronòmetre no fa salts. Alguns dispositius aturen `performance.now()` quan es
 * suspenen; per això, en tornar a la pantalla, es torna a ancorar si s'ha quedat enrere.
 */
let anchor = { wall: Date.now(), perf: performance.now() };
export const now = () => anchor.wall + performance.now() - anchor.perf;

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - now() > 1000)
    anchor = { wall: Date.now(), perf: performance.now() };
});

/** Torna l'hora i es refresca cada `ms`; amb `active` fals s'atura. */
export function useNow(ms: number, active = true): number {
  const [value, setValue] = useState(now);
  useEffect(() => {
    if (!active) return;
    const tick = () => {
      setValue(now());
    };
    tick();
    const timer = setInterval(tick, ms);
    return () => {
      clearInterval(timer);
    };
  }, [ms, active]);
  return value;
}

// ---------- Batec: última vegada que se sap que una sessió es registrava ----------

const BEAT = 'pupil-batec';

export function beat(sessionId: string): void {
  localStorage.setItem(BEAT, JSON.stringify({ sessionId, at: now() }));
}
export function lastBeat(sessionId: string): number | null {
  try {
    const value = JSON.parse(localStorage.getItem(BEAT) ?? 'null') as {
      sessionId: string;
      at: number;
    } | null;
    return value?.sessionId === sessionId ? value.at : null;
  } catch {
    return null;
  }
}
