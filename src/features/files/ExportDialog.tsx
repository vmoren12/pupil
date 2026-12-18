import { useState } from 'react';
import { createBackup } from '../../data/backup';
import { useStore } from '../../data/context';
import { todayLocal } from '../../domain/case';
import { t } from '../../i18n';
import { toCsv } from '../../io/csv';
import { caseSheets, longRows, type ExportSource } from '../../io/exportData';
import { showToast, trackSave } from '../../state/ui';
import { Segmented, TextField } from '../../ui/controls';
import { download, fileName } from '../../ui/download';
import { ConfirmDialog } from '../../ui/layout';
import { downloadSheets } from './downloads';

type Format = 'xlsx' | 'csv' | 'json';

/** Baixa les dades d'un cas. El format de PUPIL porta el cas sencer, encara que sigui nou. */
export function ExportDialog({ source, onClose }: { source: ExportSource; onClose: () => void }) {
  const store = useStore();
  const ready = source.bundles.some((b) => b.session.status !== 'running');
  const [format, setFormat] = useState<Format>(ready ? 'xlsx' : 'json');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const formats: Format[] = ready ? ['xlsx', 'csv', 'json'] : ['json'];

  const run = async () => {
    setBusy(true);
    const name = fileName(source.case.name || t('case.untitled'), todayLocal());
    const ok = await trackSave('exportar', async () => {
      if (format === 'xlsx') downloadSheets(caseSheets(source), name);
      else if (format === 'csv')
        download(new Blob([toCsv(longRows(source))], { type: 'text/csv' }), `${name}.csv`);
      else {
        const content = await createBackup(store, password, source.case.id);
        download(new Blob([content], { type: 'application/json' }), `${name}.json`);
      }
    });
    setBusy(false);
    if (ok) showToast(t('export.done'));
    onClose();
  };

  return (
    <ConfirmDialog
      danger={false}
      title={t('export.title')}
      confirm={t('export.confirm')}
      disabled={busy}
      onConfirm={() => void run()}
      onClose={onClose}
    >
      <Segmented
        label={t('export.format')}
        value={format}
        onChange={setFormat}
        options={formats.map((f) => ({ value: f, label: t(`export.${f}`) }))}
      />
      <p>{t(`export.${format}.text`)}</p>
      {format === 'json' && (
        <TextField
          type="password"
          autoComplete="new-password"
          label={t('export.password')}
          hint={t('export.password.hint')}
          value={password}
          onChange={setPassword}
        />
      )}
      <p className="muted">{t('export.private')}</p>
    </ConfirmDialog>
  );
}
