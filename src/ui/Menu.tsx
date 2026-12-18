import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { t } from '../i18n';
import { Icon, type IconName } from './Icon';
import { POPOVER, useFloating } from './useFloating';

export interface MenuItem {
  label: string;
  icon: IconName;
  danger?: boolean;
  run: () => void;
}

/** Accions secundàries d'una pantalla o d'una fila. */
export function Menu({ items, label = t('common.more') }: { items: MenuItem[]; label?: string }) {
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useFloating(
    open,
    button,
    panel,
    () => {
      setOpen(false);
    },
    'end',
  );
  useEffect(() => {
    if (open) panel.current?.querySelector('button')?.focus();
  }, [open]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const all = [...(panel.current?.querySelectorAll('button') ?? [])];
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape' || e.key === 'Tab') close();
    else if (e.key === 'ArrowDown') all[(at + 1) % all.length]?.focus();
    else if (e.key === 'ArrowUp') all.at(at - 1)?.focus();
    else if (e.key === 'Home') all[0]?.focus();
    else if (e.key === 'End') all.at(-1)?.focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className="icon-button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <Icon name="more_horiz" />
      </button>
      {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus */}
      <div
        {...POPOVER}
        ref={panel}
        role="menu"
        aria-label={label}
        className="floating"
        hidden={!open}
        onKeyDown={onKeyDown}
      >
        {open &&
          items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={item.danger ? 'floating-item danger' : 'floating-item'}
              onClick={() => {
                close();
                item.run();
              }}
            >
              <Icon name={item.icon} />
              <span className="floating-text">{item.label}</span>
            </button>
          ))}
      </div>
    </>
  );
}
