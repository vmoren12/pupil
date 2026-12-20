import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router-dom';
import { useLockEnabled } from '../data/context';
import { t, type Key } from '../i18n';
import { lockNow } from '../state/lock';
import { useLogo } from '../state/preferences';
import { dismissToast, useUi, type Toast } from '../state/ui';
import { Button, IconButton } from '../ui/controls';
import { Icon, type IconName } from '../ui/Icon';
import { Loading } from '../ui/layout';

const NAV: { to: string; label: Key; icon: IconName; className?: string }[] = [
  { to: '/observar', label: 'nav.observe', icon: 'play_arrow', className: 'nav-observe' },
  { to: '/', label: 'nav.home', icon: 'home' },
  { to: '/casos', label: 'nav.cases', icon: 'folder_open' },
  { to: '/sessions', label: 'nav.sessions', icon: 'timeline', className: 'nav-sessions' },
  { to: '/analisi', label: 'nav.analysis', icon: 'monitoring' },
  { to: '/protocols', label: 'nav.protocols', icon: 'checklist' },
  { to: '/configuracio', label: 'nav.settings', icon: 'settings', className: 'nav-settings' },
];

const TOAST_MS = 8000;

function ToastView({ toast }: { toast: Toast }) {
  const [held, setHeld] = useState(false);
  // El compte enrere s'atura mentre s'hi passa per sobre o s'hi té el focus.
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => {
      dismissToast(toast.id);
    }, TOAST_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [toast.id, held]);
  const hold = () => {
    setHeld(true);
  };
  const release = () => {
    setHeld(false);
  };
  const { action } = toast;
  return (
    <div
      className="toast"
      onMouseEnter={hold}
      onMouseLeave={release}
      onFocus={hold}
      onBlur={release}
    >
      <span>{toast.text}</span>
      {action && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            action.run();
            dismissToast(toast.id);
          }}
        >
          <Icon name="undo" />
          {action.label}
        </button>
      )}
      <IconButton
        icon="close"
        label={t('common.close')}
        onClick={() => {
          dismissToast(toast.id);
        }}
      />
    </div>
  );
}

export function Toasts() {
  const toast = useUi((s) => s.toast);
  return (
    <div className="toasts" role="status">
      {toast && <ToastView key={toast.id} toast={toast} />}
    </div>
  );
}

export function Banners() {
  const failed = useUi((s) => s.failed);
  const applyUpdate = useUi((s) => s.applyUpdate);
  const failures = Object.values(failed);
  const first = failures[0];
  return (
    <>
      <div role="alert">
        {first && (
          <div className="banner banner-error">
            <p>
              <strong>{t('save.failed')}</strong> {t(`error.${first.kind}`)}
            </p>
            <Button
              onClick={() => {
                failures.forEach((f) => {
                  f.retry();
                });
              }}
            >
              {t('save.retry')}
            </Button>
          </div>
        )}
      </div>
      {applyUpdate && (
        <div className="banner" role="status">
          <p>{t('update.ready')}</p>
          <Button icon="download" onClick={applyUpdate}>
            {t('update.apply')}
          </Button>
        </div>
      )}
    </>
  );
}

function Brand() {
  return (
    <div className="brand">
      <img src={useLogo()} alt="" width="26" height="26" />
      <Wordmark />
    </div>
  );
}

/**
 * El nom, dibuixat amb un traç arrodonit, com el pal de la P del logotip: no cal carregar cap
 * tipografia més. Cada lletra és un camí centrat al traç; l'alçada és la de les majúscules.
 */
function Wordmark() {
  return (
    <svg className="wordmark" viewBox="0 0 389 100" role="img" aria-label="PUPIL">
      <path d="M9 91V9H38A23 23 0 0 1 38 55H9 M101 9V60A31 31 0 0 0 163 60V9 M203 91V9H232A23 23 0 0 1 232 55H203 M295 9V91 M335 9V91H380" />
    </svg>
  );
}

/** Autoria i llicències, al peu del menú lateral de l'ordinador. */
function Credits() {
  return (
    <footer className="nav-credits">
      <p className="nav-credits-author">{t('credits.author')}</p>
      <p className="nav-credits-wide">{t('credits.role')}</p>
      <p className="nav-credits-wide">
        {t('credits.code')} <span aria-hidden="true">·</span> {t('credits.content')}
      </p>
      <p>{t('credits.version', { version: __APP_VERSION__ })}</p>
    </footer>
  );
}

/** Només hi és si hi ha contrasenya. */
function LockButton() {
  if (!useLockEnabled()) return null;
  return <IconButton icon="lock" label={t('lock.now')} onClick={lockNow} />;
}

export function Shell() {
  const main = useRef<HTMLElement>(null);
  return (
    <div className="shell">
      <button type="button" className="skip" onClick={() => main.current?.focus()}>
        {t('nav.skip')}
      </button>
      <header className="topbar">
        <Brand />
        <LockButton />
        <Link className="icon-button" to="/configuracio" aria-label={t('nav.settings')}>
          <Icon name="settings" />
        </Link>
      </header>
      <nav className="nav" aria-label={t('nav.label')}>
        <Brand />
        <ul>
          {NAV.map(({ to, label, icon, className }) => (
            <li key={to} className={className}>
              <NavLink to={to} end={to === '/'}>
                <Icon name={icon} />
                <span>{t(label)}</span>
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="nav-foot">
          <LockButton />
        </div>
        <Credits />
      </nav>
      <main ref={main} tabIndex={-1}>
        <Banners />
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
      <Toasts />
      <ScrollRestoration />
    </div>
  );
}
