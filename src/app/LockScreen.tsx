import { useState } from 'react';
import type { DataStore } from '../data/store';
import { WipeDialog } from '../features/settings/WipeDialog';
import { t } from '../i18n';
import { useLogo } from '../state/preferences';
import { Button, TextField } from '../ui/controls';
import { Banners, Toasts } from './Shell';

/** Demana la contrasenya abans de carregar cap dada. */
export function LockScreen({ store, onOpen }: { store: DataStore; onOpen: () => void }) {
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [wiping, setWiping] = useState(false);
  const open = async () => {
    setBusy(true);
    setProblem('');
    try {
      if (await store.lock.unlock(password)) {
        onOpen();
        return;
      }
      setProblem(t('lock.wrong'));
    } catch (e) {
      console.error(e);
      setProblem(t('error.unknown'));
    }
    setBusy(false);
  };
  return (
    <main className="lock-screen">
      <Banners />
      <img src={useLogo()} alt="" width="56" height="56" />
      <h1>{t('lock.title')}</h1>
      <p className="muted">{t('lock.where')}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void open();
        }}
      >
        <TextField
          type="password"
          autoComplete="current-password"
          label={t('lock.password')}
          error={problem || undefined}
          // eslint-disable-next-line jsx-a11y/no-autofocus -- és l'únic que es pot fer aquí
          autoFocus
          value={password}
          onChange={setPassword}
        />
        <Button type="submit" variant="primary" icon="lock_open" disabled={busy || !password}>
          {t(busy ? 'lock.opening' : 'lock.open')}
        </Button>
      </form>
      <details>
        <summary>{t('lock.forgot')}</summary>
        <p>{t('lock.forgot.text')}</p>
        <Button
          icon="delete"
          onClick={() => {
            setWiping(true);
          }}
        >
          {t('settings.wipe')}
        </Button>
      </details>
      {wiping && (
        <WipeDialog
          store={store}
          onDone={onOpen}
          onClose={() => {
            setWiping(false);
          }}
        />
      )}
      <Toasts />
    </main>
  );
}
