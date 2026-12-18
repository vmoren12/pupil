import { useState } from 'react';
import { createBackup } from '../../data/backup';
import { useStore } from '../../data/context';
import { todayLocal } from '../../domain/case';
import { t } from '../../i18n';
import { showToast, trackSave } from '../../state/ui';
import { Button, TextField } from '../../ui/controls';
import { download } from '../../ui/download';
import { RestoreButton } from '../files/RestoreButton';
import { Section } from '../../ui/layout';

/** Còpia de seguretat en un fitxer, amb contrasenya opcional, i recuperació. */
export function Backup() {
  const store = useStore();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    const ok = await trackSave('backup', async () => {
      const content = new Blob([await createBackup(store, password)], { type: 'application/json' });
      download(content, `pupil-${todayLocal()}.json`);
    });
    setBusy(false);
    if (!ok) return;
    setPassword('');
    showToast(t('backup.done'));
  };
  return (
    <Section title={t('backup.title')} icon="download">
      <p className="muted">{t('backup.text')}</p>
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          void create();
        }}
      >
        <TextField
          type="password"
          autoComplete="new-password"
          label={t('backup.password')}
          hint={t('backup.password.hint')}
          value={password}
          onChange={setPassword}
        />
        <Button type="submit" icon={password ? 'lock' : 'download'} disabled={busy}>
          {t(password ? 'backup.create.locked' : 'backup.create')}
        </Button>
      </form>
      <div className="actions">
        <RestoreButton label={t('backup.restore')} canReplace />
      </div>
    </Section>
  );
}
