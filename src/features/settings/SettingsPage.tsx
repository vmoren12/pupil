import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { isInstalled, requestPersistence, storageStatus, useInstall } from '../../app/browser';
import { ThemeSwitch } from '../../app/ThemeSwitch';
import { useStore, useTrash } from '../../data/context';
import { formatNumber, t, tn } from '../../i18n';
import { TEXT_SCALES, usePreferences } from '../../state/preferences';
import { Button, Segmented, Switch, TextField } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { Page, Section } from '../../ui/layout';
import { Backup } from './Backup';
import { ExampleSection } from './ExampleSection';
import { LockSection } from './LockSection';
import { WipeDialog } from './WipeDialog';

function Appearance() {
  const textScale = usePreferences((s) => s.textScale);
  return (
    <Section title={t('settings.appearance')} icon="contrast">
      <div className="row">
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

export function SettingsPage() {
  return (
    <Page title={t('settings.title')}>
      <Help />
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
