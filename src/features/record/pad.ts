import { useEffect, useRef } from 'react';
import type { Change } from '../../domain/session';
import type { BehaviorCode, BehaviorEvent, Id, Subject } from '../../domain/types';
import type { Recorder, RecorderState } from '../../state/recorder';

export type Panel = { kind: 'event'; id: Id } | { kind: 'comment'; atMs: number };

/** El que necessita qualsevol superfície de registre. */
export interface Pad {
  recorder: Recorder;
  state: RecorderState;
  subjects: Subject[];
  /** Subjecte a qui s'apunta el que es toca; null si s'observa el grup sencer. */
  subjectId: Id | null;
  paused: boolean;
  /** Temps efectiu a l'hora absoluta donada. */
  timeAt: (at: number) => number;
  openPanel: (panel: Panel | null) => void;
}

/** Esdeveniment que acaben de crear uns canvis. */
export const createdEvent = (changes: Change[]): BehaviorEvent | null =>
  changes.reduce<BehaviorEvent | null>(
    (found, c) => (c.kind === 'event' && c.before === null ? c.after : found),
    null,
  );

export const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.matches('input, textarea, [role="combobox"]');

/** Una tecla per codi. */
export function useCodeKeys(
  codes: BehaviorCode[],
  active: boolean,
  onCode: (code: BehaviorCode) => void,
): void {
  const run = useRef(onCode);
  useEffect(() => {
    run.current = onCode;
  });
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      const code = codes.find((c) => c.shortcut && c.shortcut === e.key.toLowerCase());
      if (!code) return;
      e.preventDefault();
      run.current(code);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [codes, active]);
}
