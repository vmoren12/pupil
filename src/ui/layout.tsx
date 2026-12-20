import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { inkOn } from '../domain/palette';
import type { BehaviorCode } from '../domain/types';
import { t } from '../i18n';
import { useUi } from '../state/ui';
import { Button } from './controls';
import { Icon, type IconName } from './Icon';

/** La primera pantalla no mou el focus: el navegador ja comença pel principi del document. */
const focus = { firstPage: true };

export function Page({
  title,
  meta,
  back,
  actions,
  children,
}: {
  title: string;
  /** Línia de context sota el títol. */
  meta?: ReactNode;
  back?: { to: string; page: string };
  actions?: ReactNode;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `${title} - PUPIL`;
  }, [title]);
  // En canviar de pantalla, el lector de pantalla i el teclat comencen pel títol.
  useEffect(() => {
    if (!focus.firstPage) heading.current?.focus();
    focus.firstPage = false;
  }, []);
  return (
    <div className="page">
      {back && (
        <Link className="back" to={back.to}>
          <Icon name="arrow_back" />
          <span>{back.page}</span>
        </Link>
      )}
      <header className="page-header">
        <div>
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          {meta && <div className="page-meta">{meta}</div>}
        </div>
        {actions && <div className="actions">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

export function Meta({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <span className="meta">
      <Icon name={icon} />
      {children}
    </span>
  );
}

export function Section({
  title,
  icon,
  actions,
  flush = false,
  children,
}: {
  title: string;
  icon?: IconName;
  actions?: ReactNode;
  /** Contingut sense marge interior: llistes i taules que arriben a la vora. */
  flush?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={flush ? 'section section-flush' : 'section'} aria-labelledby={id}>
      <div className="section-header">
        <h2 id={id}>
          {icon && <Icon name={icon} />}
          {title}
        </h2>
        {actions && <div className="actions">{actions}</div>}
      </div>
      <div className="section-body">{children}</div>
    </section>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name={icon} />
      </span>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Loading() {
  return (
    <p className="loading" role="status">
      {t('common.loading')}
    </p>
  );
}

export function NotFound() {
  return (
    <Page title={t('notFound.title')}>
      <p className="muted">{t('notFound.text')}</p>
      <p>
        <Link to="/">{t('notFound.home')}</Link>
      </p>
    </Page>
  );
}

/** Estat del desament automàtic. Els errors surten a l'avís global, a tot arreu. */
export function SaveIndicator() {
  const saving = useUi((s) => s.saving > 0);
  const failed = useUi((s) => Object.keys(s.failed).length > 0);
  if (failed) return null;
  return (
    <span className="meta" data-testid="save-state" data-saving={saving}>
      {!saving && <Icon name="check" />}
      {t(saving ? 'save.saving' : 'save.saved')}
    </span>
  );
}

/** Fitxa d'un codi. El color no va mai sol: sempre porta l'abreviatura. */
export function CodeTile({
  code,
}: {
  code: Pick<BehaviorCode, 'abbreviation' | 'color' | 'kind'>;
}) {
  return (
    <span
      className={`code-tile code-tile-${code.kind}`}
      style={{ backgroundColor: code.color, color: inkOn(code.color) }}
    >
      {code.abbreviation || '?'}
    </span>
  );
}

export function ConfirmDialog({
  title,
  confirm,
  cancel = t('common.cancel'),
  danger = true,
  disabled = false,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  confirm: string;
  /** Text del botó que tanca sense fer res. */
  cancel?: string;
  danger?: boolean;
  disabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!disabled) onConfirm();
        }}
      >
        <h2 id={id}>{title}</h2>
        {children}
        <div className="actions">
          <Button onClick={onClose}>{cancel}</Button>
          <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={disabled}>
            {confirm}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
