import { useRef, type ReactNode } from 'react';
import { inkOn } from '../../domain/palette';
import type { BehaviorCode } from '../../domain/types';
import { t } from '../../i18n';
import { now } from '../../state/clock';
import { Icon } from '../../ui/Icon';
import { KIND_ICONS } from '../../ui/names';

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
  lasting = false,
  onTap,
  onHold,
}: {
  code: BehaviorCode;
  /** Estat obert o codi marcat; sense valor, en codis puntuals. */
  pressed?: boolean | undefined;
  disabled?: boolean;
  /** Recompte o temps que fa que l'estat és obert. */
  status?: ReactNode;
  /** Codi d'estat en un registre continu: un toc l'obre i un altre el tanca. */
  lasting?: boolean;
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
      data-lasting={lasting || undefined}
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
      {lasting && (
        <span className="code-button-kind" title={t('record.lasting.title')}>
          <Icon name={KIND_ICONS.state} />
          <span className="visually-hidden">{t('record.lasting')}</span>
        </span>
      )}
      <span className="code-button-foot">
        <span className="code-button-status">{status}</span>
        {code.shortcut && <kbd>{code.shortcut.toUpperCase()}</kbd>}
      </span>
    </button>
  );
}
