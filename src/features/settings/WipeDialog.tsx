import { useState } from 'react';
import { wipeJournal } from '../../data/journal';
import type { DataStore } from '../../data/store';
import { t } from '../../i18n';
import { restartOtherTabs } from '../../state/lock';
import { resetPreferences } from '../../state/preferences';
import { showToast, trackSave } from '../../state/ui';
import { TextField } from '../../ui/controls';
import { ConfirmDialog } from '../../ui/layout';

export function WipeDialog({
  store,
  onDone,
  onClose,
}: {
  store: DataStore;
  onDone?: () => void;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState('');
  const word = t('settings.wipe.word');
  const wipe = async () => {
    onClose();
    if (!(await trackSave('wipe', store.wipe))) return;
    wipeJournal();
    resetPreferences();
    restartOtherTabs();
    showToast(t('settings.wipe.done'));
    onDone?.();
  };
  return (
    <ConfirmDialog
      title={t('settings.wipe')}
      confirm={t('settings.wipe')}
      disabled={typed.trim().toUpperCase() !== word}
      onConfirm={() => void wipe()}
      onClose={onClose}
    >
      <p>{t('settings.wipe.text')}</p>
      <TextField label={t('settings.wipe.type', { word })} value={typed} onChange={setTyped} />
    </ConfirmDialog>
  );
}
