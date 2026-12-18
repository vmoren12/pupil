import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Icon, type IconName } from './Icon';
import { POPOVER, useFloating } from './useFloating';

export interface Option<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
  color?: string;
  description?: string;
  group?: string;
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function Mark({ option }: { option: Option<string> }) {
  if (option.color) return <span className="dot" style={{ backgroundColor: option.color }} />;
  return option.icon ? <Icon name={option.icon} /> : null;
}

/**
 * Desplegable accessible (patró combobox de només selecció): fletxes, Inici, Fi, escriure per
 * buscar, Retorn i Escapament. Al mòbil, les opcions surten des de baix.
 */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = '',
  hideLabel = false,
  hint,
}: {
  label: string;
  value: T | null;
  options: Option<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  hideLabel?: boolean;
  hint?: string;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const typed = useRef({ text: '', at: 0 });
  const selected = options.find((o) => o.value === value);
  const optionId = (i: number) => `${id}-${String(i)}`;

  useFloating(open, button, list, () => {
    setOpen(false);
  });
  useEffect(() => {
    if (open)
      document.getElementById(`${id}-${String(active)}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, id]);

  const show = () => {
    setActive(
      Math.max(
        0,
        options.findIndex((o) => o.value === value),
      ),
    );
    setOpen(true);
  };
  const choose = (index: number) => {
    const option = options[index];
    setOpen(false);
    button.current?.focus();
    if (option && option.value !== value) onChange(option.value);
  };
  const search = (key: string) => {
    const at = Date.now();
    const text = at - typed.current.at < 700 ? typed.current.text + key : key;
    typed.current = { text, at };
    const found = options.findIndex((o) => plain(o.label).startsWith(plain(text)));
    if (found < 0) return;
    if (!open) setOpen(true);
    setActive(found);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const last = options.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: last,
      PageDown: Math.min(active + 8, last),
      PageUp: Math.max(active - 8, 0),
    };
    if (e.key in moves) {
      if (open) setActive(moves[e.key] ?? 0);
      else show();
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (open) choose(active);
      else show();
    } else if (e.key === 'Escape' && open) setOpen(false);
    else if (e.key === 'Tab') {
      setOpen(false);
      return;
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) search(e.key);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div className="field">
      <span id={`${id}-label`} className={hideLabel ? 'visually-hidden' : 'field-label'}>
        {label}
      </span>
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <button
        ref={button}
        type="button"
        role="combobox"
        className="select"
        aria-labelledby={`${id}-label`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? optionId(active) : undefined}
        onKeyDown={onKeyDown}
        onClick={() => {
          if (open) setOpen(false);
          else show();
        }}
      >
        {selected && <Mark option={selected} />}
        <span className={selected ? 'select-value' : 'select-value muted'}>
          {selected?.label ?? placeholder}
        </span>
        <Icon name="expand_more" />
      </button>
      <div
        {...POPOVER}
        ref={list}
        id={`${id}-list`}
        role="listbox"
        aria-labelledby={`${id}-label`}
        className="floating"
        hidden={!open}
      >
        {open &&
          options.map((o, i) => (
            <div key={o.value} role="presentation">
              {o.group && o.group !== options[i - 1]?.group && (
                <div className="floating-group" role="presentation">
                  {o.group}
                </div>
              )}
              {/* El teclat es gestiona des del botó, que conserva el focus. */}
              {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus */}
              <div
                id={optionId(i)}
                role="option"
                aria-selected={o.value === value}
                className="floating-item"
                data-active={i === active}
                onPointerMove={() => {
                  setActive(i);
                }}
                onClick={() => {
                  choose(i);
                }}
              >
                <Mark option={o} />
                <span className="floating-text">
                  {o.label}
                  {o.description && <small>{o.description}</small>}
                </span>
                {o.value === value && <Icon name="check" />}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
