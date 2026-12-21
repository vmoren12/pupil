import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { isInstalled, requestPersistence, storageStatus, useInstall } from '../../app/browser';
import { CONTACT_EMAIL, REPOSITORY } from '../../app/links';
import { ThemeSwitch } from '../../app/ThemeSwitch';
import { useStore, useTrash } from '../../data/context';
import { formatNumber, t, tn } from '../../i18n';
import {
  ACCENT_COLORS,
  ACCENTS,
  LOOKS,
  TEXT_SCALES,
  usePreferences,
} from '../../state/preferences';
import { showToast } from '../../state/ui';
import { copyText } from '../../ui/clipboard';
import { Button, IconButton, Segmented, Switch, TextField } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { Page, Section } from '../../ui/layout';
import { Backup } from './Backup';
import { ExampleSection } from './ExampleSection';
import { LockSection } from './LockSection';
import { WipeDialog } from './WipeDialog';

/** El color principal es tria per la mostra; el nom és per als lectors de pantalla i el cursor. */
function AccentPicker() {
  const accent = usePreferences((s) => s.accent);
  const name = useId();
  return (
    <fieldset className="field">
      <legend className="field-label">{t('settings.accent')}</legend>
      <div className="swatches swatches-accent">
        {ACCENTS.map((v) => (
          <label key={v} title={t(`settings.accent.${v}`)}>
            <input
              type="radio"
              name={name}
              aria-label={t(`settings.accent.${v}`)}
              checked={v === accent}
              onChange={() => {
                usePreferences.setState({ accent: v });
              }}
            />
            <span style={{ backgroundColor: ACCENT_COLORS[v] }} data-accent-swatch={v}>
              {v === accent && <Icon name="check" />}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Appearance() {
  const textScale = usePreferences((s) => s.textScale);
  const look = usePreferences((s) => s.look);
  return (
    <Section title={t('settings.appearance')} icon="contrast">
      <div className="row">
        <Segmented
          label={t('settings.look')}
          value={look}
          onChange={(value) => {
            usePreferences.setState({ look: value });
          }}
          options={LOOKS.map((v) => ({ value: v, label: t(`settings.look.${v}`) }))}
        />
        <AccentPicker />
        <ThemeSwitch />
        <Segmented
          label={t('settings.textSize')}
          value={textScale}
          onChange={(value) => {
            usePreferences.setState({ textScale: value });
          }}
          options={TEXT_SCALES.map((v) => ({ value: v, label: `${String(v)}%` }))}
        />
      </div>
    </Section>
  );
}

function Recording() {
  const { sound, vibration, observer } = usePreferences();
  return (
    <Section title={t('settings.recording')} icon="notifications_active">
      <div className="form">
        <div className="row">
          <Switch
            icon={sound ? 'volume_up' : 'volume_off'}
            label={t('alerts.sound')}
            checked={sound}
            onChange={(value) => {
              usePreferences.setState({ sound: value });
            }}
          />
          <Switch
            icon="vibration"
            label={t('alerts.vibration')}
            checked={vibration}
            onChange={(value) => {
              usePreferences.setState({ vibration: value });
            }}
          />
        </div>
        <TextField
          label={t('prepare.observer')}
          hint={t('settings.observer.hint')}
          value={observer}
          onChange={(value) => {
            usePreferences.setState({ observer: value });
          }}
        />
      </div>
    </Section>
  );
}

function Storage() {
  const trash = useTrash();
  const [status, setStatus] = useState<Awaited<ReturnType<typeof storageStatus>>>(null);
  const [refused, setRefused] = useState(false);
  useEffect(() => {
    void storageStatus().then(setStatus);
  }, []);
  const protect = async () => {
    setRefused(!(await requestPersistence()));
    setStatus(await storageStatus());
  };
  return (
    <Section title={t('settings.data')} icon="shield" flush>
      {status && (
        <div className="storage">
          <p>
            {t('settings.storage.used', { size: formatNumber(status.usedMb) })}{' '}
            {t(status.persisted ? 'settings.storage.persisted' : 'settings.storage.notPersisted')}
          </p>
          {!status.persisted && (
            <Button icon="shield" onClick={() => void protect()}>
              {t('settings.storage.protect')}
            </Button>
          )}
          <p role="status" className="muted">
            {refused && t('settings.storage.refused')}
          </p>
        </div>
      )}
      <ul className="list">
        <li>
          <Link className="list-row" to="/configuracio/paperera">
            <Icon name="delete" />
            <span className="list-text">
              <span className="list-title">{t('trash.title')}</span>
            </span>
            <span className="list-counts">{trash && tn('settings.trash.count', trash.length)}</span>
          </Link>
        </li>
        <li>
          <Link className="list-row" to="/configuracio/privadesa">
            <Icon name="lock" />
            <span className="list-text">
              <span className="list-title">{t('privacy.title')}</span>
            </span>
          </Link>
        </li>
      </ul>
    </Section>
  );
}

function Install() {
  const event = useInstall((s) => s.event);
  if (isInstalled()) return null;
  return (
    <Section title={t('settings.install')} icon="touch_app">
      <p className="muted">{t('settings.install.text')}</p>
      {event && (
        <Button icon="download" onClick={() => void event.prompt()}>
          {t('settings.install')}
        </Button>
      )}
    </Section>
  );
}

function Wipe() {
  const store = useStore();
  const [open, setOpen] = useState(false);
  return (
    <Section title={t('settings.wipe')} icon="warning">
      <p className="muted">{t('settings.wipe.text')}</p>
      <Button
        icon="delete"
        onClick={() => {
          setOpen(true);
        }}
      >
        {t('settings.wipe')}
      </Button>
      {open && (
        <WipeDialog
          store={store}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </Section>
  );
}

const HELP = [
  ['/ajuda', 'menu_book', 'help.guide', 'help.guide.text'],
  ['/ajuda/metode', 'rule', 'help.method', 'help.method.text'],
] as const;

function Help() {
  return (
    <Section title={t('help.title')} icon="help" flush>
      <ul className="list">
        {HELP.map(([to, icon, title, text]) => (
          <li key={to}>
            <Link className="list-row" to={to}>
              <Icon name={icon} />
              <span className="list-text">
                <span className="list-title">{t(title)}</span>
                <span className="list-meta">{t(text)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** On enviar suggeriments i errors: una incidència a GitHub o un correu, amb la versió escrita. */
function Feedback() {
  const version = __APP_VERSION__;
  const subject = t('feedback.subject', { version });
  const body = t('feedback.body', { version });
  const issue = `${REPOSITORY}/issues/new?${new URLSearchParams({ title: subject, body }).toString()}`;
  const mail = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return (
    <Section title={t('feedback.title')} icon="add_comment" flush>
      <p className="muted section-text">{t('feedback.text')}</p>
      <ul className="list">
        <li>
          <a className="list-row" href={issue} target="_blank" rel="noopener noreferrer">
            <Icon name="flag" />
            <span className="list-text">
              <span className="list-title">{t('feedback.github')}</span>
              <span className="list-meta">{t('feedback.github.text')}</span>
            </span>
          </a>
        </li>
        <li className="list-split">
          <a className="list-row" href={mail}>
            <Icon name="chat" />
            <span className="list-text">
              <span className="list-title">{t('feedback.email')}</span>
              <span className="list-meta">{CONTACT_EMAIL}</span>
            </span>
          </a>
          <IconButton
            icon="content_copy"
            label={t('feedback.email.copy')}
            onClick={() => {
              void copyText(CONTACT_EMAIL).then((ok) => {
                if (ok) showToast(t('feedback.email.copied'));
              });
            }}
          />
        </li>
      </ul>
    </Section>
  );
}

export function SettingsPage() {
  return (
    <Page title={t('settings.title')}>
      <Help />
      <Feedback />
      <Appearance />
      <Recording />
      <LockSection />
      <Backup />
      <Storage />
      <ExampleSection />
      <Install />
      <Wipe />
      <p className="muted">{t('settings.version', { version: __APP_VERSION__ })}</p>
    </Page>
  );
}
