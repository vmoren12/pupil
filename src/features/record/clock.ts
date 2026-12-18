import { useEffect, useRef } from 'react';
import { effectiveAt, isPaused } from '../../domain/session';
import type { AlertSettings, Session } from '../../domain/types';
import { alertUser } from '../../state/alerts';
import { useNow } from '../../state/clock';

/** Temps efectiu de la sessió, refrescat cada `every` ms. */
export function useElapsed(session: Session, every: number): number {
  const clock = useNow(every, !isPaused(session));
  // En continuar, l'hora llegida encara pot ser d'abans de la pausa: no es torna mai enrere.
  return effectiveAt(session, Math.max(clock, session.pauses.at(-1)?.endedAt ?? 0));
}

/** Avisa cada vegada que el comptador avança. */
export function useAlert(step: number, settings: AlertSettings): void {
  const last = useRef(step);
  useEffect(() => {
    if (step > last.current) alertUser(settings);
    last.current = step;
  }, [step, settings]);
}
