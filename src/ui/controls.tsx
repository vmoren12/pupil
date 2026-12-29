import {
  useEffect,
  useId,
  useRef,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';

interface ButtonLook {
  variant?: Variant;
  icon?: IconName;
  /** En lloc de la icona, una marca pròpia (per exemple, la d'un codi). */
  lead?: ReactNode;
  children: ReactNode;
}

export function Button({
  variant = 'secondary',
  icon,
  lead,
  children,
  type = 'button',
  ...rest
}: ButtonLook & Omit<ComponentProps<'button'>, 'className'>) {
  return (
    <button type={type} className={`button button-${variant}`} {...rest}>
      {lead}
      {!lead && icon && <Icon name={icon} />}
      <span>{children}</span>
    </button>
  );
}

export function LinkButton({
  variant = 'secondary',
  icon,
  children,
  to,
}: ButtonLook & { to: string }) {
  return (
    <Link className={`button button-${variant}`} to={to}>
      {icon && <Icon name={icon} />}
      <span>{children}</span>
    </Link>
  );
}

export function IconButton({
  icon,
  label,
  ...rest
}: { icon: IconName; label: string } & Omit<ComponentProps<'button'>, 'className' | 'children'>) {
  return (
    <button type="button" className="icon-button" aria-label={label} title={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
}

export interface FieldProps {
  label: string;
  /** L’etiqueta continua existint per als lectors de pantalla. */
  hideLabel?: boolean;
  hint?: string;
  /** Avís que no impedeix continuar. */
  warning?: string | undefined;
  error?: string | undefined;
}

interface ControlProps {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': boolean | undefined;
}

/** Etiqueta, ajuda i avisos comuns; `children` rep els atributs que hi enllacen el control. */
function Field({
  label,
  hideLabel = false,
  hint,
  warning,
  error,
  children,
}: FieldProps & { children: (control: ControlProps) => ReactNode }) {
  const id = useId();
  const message = error ?? warning;
  const describedBy = [hint && `${id}-hint`, message && `${id}-message`].filter(Boolean).join(' ');
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : 'field-label'}>
        {label}
      </label>
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {children({
        id,
        'aria-describedby': describedBy || undefined,
        'aria-invalid': error ? true : undefined,
      })}
      <div role="status">
        {message && (
          <p className={error ? 'message message-error' : 'message'} id={`${id}-message`}>
            <Icon name={error ? 'error' : 'warning'} />
            <span>{message}</span>
          </p>
        )}
      </div>
    </div>
  );
}

type Native<E extends 'input' | 'textarea'> = Omit<
  ComponentProps<E>,
  'onChange' | 'value' | 'id' | 'className' | 'children'
>;
interface TextValue {
  value: string;
  onChange: (value: string) => void;
}

export function TextField({
  label,
  hideLabel = false,
  hint,
  warning,
  error,
  onChange,
  ...rest
}: FieldProps & Native<'input'> & TextValue) {
  return (
    <Field {...{ label, hideLabel, hint, warning, error }}>
      {(control) => (
        <input
          type="text"
          autoComplete="off"
          {...rest}
          {...control}
          onChange={(e) => {
            onChange(e.target.value);
          }}
        />
      )}
    </Field>
  );
}

export function TextArea({
  label,
  hideLabel = false,
  hint,
  warning,
  error,
  onChange,
  ...rest
}: FieldProps & Native<'textarea'> & TextValue) {
  return (
    <Field {...{ label, hideLabel, hint, warning, error }}>
      {(control) => (
        <textarea
          rows={2}
          {...rest}
          {...control}
          onChange={(e) => {
            onChange(e.target.value);
          }}
        />
      )}
    </Field>
  );
}

/** Número amb botons de més i menys i la unitat al costat. */
export function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  const set = (n: number) => {
    onChange(Math.min(max, Math.max(min, n)));
  };
  return (
    <Field label={label}>
      {(control) => (
        <div className="number">
          <IconButton
            icon="remove"
            label={t('common.less', { label })}
            disabled={value <= min}
            onClick={() => {
              set(value - step);
            }}
          />
          <input
            {...control}
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            value={value}
            onChange={(e) => {
              if (e.target.value !== '') set(Math.round(Number(e.target.value)));
            }}
          />
          <IconButton
            icon="add"
            label={t('common.plus', { label })}
            disabled={value >= max}
            onClick={() => {
              set(value + step);
            }}
          />
          {unit && <span className="muted">{unit}</span>}
        </div>
      )}
    </Field>
  );
}

/** Valor aproximat que es busca movent: el text diu el valor triat. */
export function Slider({
  label,
  value,
  min = 0,
  max,
  step,
  text,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  step: number;
  text: string;
  onChange: (value: number) => void;
}) {
  return (
    <Field label={label}>
      {(control) => (
        <div className="slider">
          <input
            {...control}
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            aria-valuetext={text}
            style={{ '--at': `${String(((value - min) / (max - min)) * 100)}%` } as CSSProperties}
            onChange={(e) => {
              onChange(Number(e.target.value));
            }}
          />
          <output>{text}</output>
        </div>
      )}
    </Field>
  );
}

export interface Choice<T> {
  value: T;
  label: string;
  icon?: IconName;
}

/** Tria única entre poques opcions, totes a la vista. Amb `iconOnly`, només icones. */
export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  iconOnly = false,
  hideLabel = false,
}: {
  label: string;
  value: T | null;
  options: readonly Choice<T>[];
  onChange: (value: T) => void;
  iconOnly?: boolean;
  hideLabel?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="field">
      <legend className={hideLabel ? 'visually-hidden' : 'field-label'}>{label}</legend>
      <div className="segmented">
        {options.map((o) => (
          <label key={o.value} title={iconOnly ? o.label : undefined}>
            <input
              type="radio"
              name={name}
              aria-label={o.label}
              checked={o.value === value}
              onChange={() => {
                onChange(o.value);
              }}
            />
            <span>
              {o.icon && <Icon name={o.icon} />}
              {!iconOnly && o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Tria de diversos elements o, amb `single`, d'un com a màxim. */
export function Chips({
  label,
  value,
  options,
  onChange,
  single = false,
  hideLabel = false,
}: {
  label: string;
  value: string[];
  options: { value: string; label: string; color?: string }[];
  onChange: (value: string[]) => void;
  single?: boolean;
  hideLabel?: boolean;
}) {
  return (
    <fieldset className="field">
      <legend className={hideLabel ? 'visually-hidden' : 'field-label'}>{label}</legend>
      <div className="chips">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              className="chip"
              aria-pressed={on}
              onClick={() => {
                if (on) onChange(value.filter((v) => v !== o.value));
                else onChange(single ? [o.value] : [...value, o.value]);
              }}
            >
              {o.color && <span className="dot" style={{ backgroundColor: o.color }} />}
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Switch({
  label,
  icon,
  describedBy,
  checked,
  onChange,
  onBlocked,
}: {
  label: string;
  icon?: IconName;
  /** Id del text que explica què fa, si n'hi ha. */
  describedBy?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /**
   * Si hi és, l'interruptor es veu desactivat però es pot tocar: no canvia i, en lloc
   * d'això, es crida aquesta funció per explicar què cal fer abans.
   */
  onBlocked?: () => void;
}) {
  return (
    <label className="switch">
      {icon && <Icon name={icon} />}
      <span>{label}</span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        aria-describedby={describedBy}
        aria-disabled={onBlocked ? true : undefined}
        onChange={(e) => {
          if (onBlocked) onBlocked();
          else onChange(e.target.checked);
        }}
      />
      <i aria-hidden="true" />
    </label>
  );
}

export function SearchField({ label, value, onChange }: { label: string } & TextValue) {
  return (
    <div className="search">
      <Icon name="search" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      />
    </div>
  );
}

export function Tabs<T extends string>({
  label,
  value,
  tabs,
  onChange,
}: {
  label: string;
  value: T;
  tabs: { value: T; label: string; icon: IconName; badge?: number }[];
  onChange: (value: T) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  // Al mòbil no hi caben totes: la triada sempre s'ha de veure sencera.
  useEffect(() => {
    const chosen = list.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    const row = list.current;
    if (chosen && row)
      row.scrollLeft =
        chosen.offsetLeft - row.offsetLeft - (row.clientWidth - chosen.clientWidth) / 2;
  }, [value]);
  return (
    <div className="tabs" role="tablist" aria-label={label} ref={list}>
      {tabs.map((tab, i) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          id={`tab-${tab.value}`}
          aria-selected={tab.value === value}
          aria-controls="tab-panel"
          tabIndex={tab.value === value ? 0 : -1}
          onClick={() => {
            onChange(tab.value);
          }}
          onKeyDown={(e) => {
            const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: -1 }[e.key];
            const next = to === undefined ? undefined : tabs.at(to % tabs.length);
            if (!next) return;
            e.preventDefault();
            onChange(next.value);
            document.getElementById(`tab-${next.value}`)?.focus();
          }}
        >
          <Icon name={tab.icon} />
          {tab.label}
          {tab.badge !== undefined && tab.badge > 0 && <span className="badge">{tab.badge}</span>}
        </button>
      ))}
    </div>
  );
}

export function TabPanel({ tab, children }: { tab: string; children: ReactNode }) {
  return (
    <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="tab-panel">
      {children}
    </div>
  );
}

export function WhatMeans({ children }: { children: ReactNode }) {
  return (
    <details className="what-means">
      <summary>
        <Icon name="help" />
        <span>{t('common.whatMeans')}</span>
      </summary>
      <div>{children}</div>
    </details>
  );
}
