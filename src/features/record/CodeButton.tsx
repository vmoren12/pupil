import { useRef, type ReactNode } from 'react';
import { inkOn } from '../../domain/palette';
import type { BehaviorCode } from '../../domain/types';
import { now } from '../../state/clock';

const HOLD_MS = 500;

/**
 * Botó gran d'un codi. Compta l'hora en què es prem, no la de deixar-lo anar. Mantenir-lo premut
 * obre els detalls sense aturar el rellotge.
 */
export function CodeButton({
  code,
  pressed,
  disabled,
  status,
  onTap,
  onHold,
}: {
  code: BehaviorCode;
  /** Estat obert o codi marcat; sense valor, en codis puntuals. */
  pressed?: boolean | undefined;
  disabled?: boolean;
  /** Recompte o temps que fa que l'estat és obert. */
  status?: ReactNode;
  onTap: (at: number) => void;
  onHold?: (at: number) => void;
}) {
  const press = useRef<{ at: number; held: boolean; timer?: ReturnType<typeof setTimeout> }>();
  const release = () => {
    clearTimeout(press.current?.timer);
  };
  return (
    <button
      type="button"
      className="code-button"
      aria-pressed={pressed}
      disabled={disabled}
      style={pressed ? { backgroundColor: code.color, color: inkOn(code.color) } : undefined}
      onContextMenu={(e) => {
        e.preventDefault();
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const at = now();
        const started: NonNullable<typeof press.current> = { at, held: false };
        if (onHold)
          started.timer = setTimeout(() => {
            started.held = true;
            onHold(at);
          }, HOLD_MS);
        press.current = started;
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onClick={() => {
        const started = press.current;
        press.current = undefined;
        if (!started?.held) onTap(started?.at ?? now());
      }}
    >
      <span
        className="code-button-mark"
        style={{ backgroundColor: code.color, color: inkOn(code.color) }}
      >
        {code.abbreviation}
      </span>
      <span className="code-button-name">{code.name}</span>
      <span className="code-button-foot">
        <span className="code-button-status">{status}</span>
        {code.shortcut && <kbd>{code.shortcut.toUpperCase()}</kbd>}
      </span>
    </button>
  );
}
