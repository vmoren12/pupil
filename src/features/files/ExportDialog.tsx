import { useState } from 'react';
import { createBackup } from '../../data/backup';
import { useStore } from '../../data/context';
import { todayLocal } from '../../domain/case';
import type { Id } from '../../domain/types';
import { t } from '../../i18n';
import { toCsv } from '../../io/csv';
import { caseSheets, longRows, type ExportSource } from '../../io/exportData';
import { showToast, trackSave } from '../../state/ui';
import { Segmented, TextField } from '../../ui/controls';
import { download, fileName } from '../../ui/download';
import { ConfirmDialog } from '../../ui/layout';
import { sessionLabel } from '../sessions/title';
import { downloadSheets } from './downloads';

type Format = 'xlsx' | 'csv' | 'json';
type Scope = 'all' | 'some';

/**
 * Baixa les dades d'un cas: sencer o només les sessions triades. En format de PUPIL hi va també
 * el cas, amb els alumnes i el protocol, perquè l'altre dispositiu hi pugui afegir les sessions.
 */
export function ExportDialog({
  source: whole,
  initial,
  onClose,
}: {
  source: ExportSource;
  /** Sessions triades d'entrada (`'all'`, totes); si hi és, comença per «Algunes sessions». */
  initial?: Id[] | 'all';
  onClose: () => void;
}) {
  const store = useStore();
  const [scope, setScope] = useState<Scope>(initial ? 'some' : 'all');
  const [chosen, setChosen] = useState<Id[]>(
    initial === undefined || initial === 'all' ? whole.bundles.map((b) => b.session.id) : initial,
  );
  const source =
    scope === 'all'
      ? whole
      : { ...whole, bundles: whole.bundles.filter((b) => chosen.includes(b.session.id)) };
  const ready = source.bundles.some((b) => b.session.status !== 'running');
  // Des d'una sessió o de la llista de sessions, el més habitual és passar-les a un altre dispositiu.
  const [picked, setFormat] = useState<Format>(initial || !ready ? 'json' : 'xlsx');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const formats: Format[] = ready ? ['xlsx', 'csv', 'json'] : ['json'];
  const format = formats.includes(picked) ? picked : 'json';

  const run = async () => {
    setBusy(true);
    const name = fileName(source.case.name || t('case.untitled'), todayLocal());
    const ok = await trackSave('exportar', async () => {
      if (format === 'xlsx') downloadSheets(caseSheets(source), name);
      else if (format === 'csv')
        download(new Blob([toCsv(longRows(source))], { type: 'text/csv' }), `${name}.csv`);
      else {
        const content = await createBackup(
          store,
          password,
          source.case.id,
          scope === 'all' ? undefined : chosen,
        );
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
      disabled={busy || (scope === 'some' && chosen.length === 0)}
      onConfirm={() => void run()}
      onClose={onClose}
    >
      {whole.bundles.length > 1 && (
        <Segmented
          label={t('export.scope')}
          value={scope}
          onChange={setScope}
          options={[
            { value: 'all', label: t('export.scope.all') },
            { value: 'some', label: t('export.scope.some') },
          ]}
        />
      )}
      {scope === 'some' && (
        <fieldset className="checks export-sessions">
          <legend className="visually-hidden">{t('export.sessions')}</legend>
          {whole.bundles.map(({ session: s }) => (
            <label key={s.id} className="check">
              <input
                type="checkbox"
                checked={chosen.includes(s.id)}
                onChange={(e) => {
                  setChosen(
                    e.target.checked ? [...chosen, s.id] : chosen.filter((id) => id !== s.id),
                  );
                }}
              />
              <span>{[sessionLabel(s), s.observer].filter(Boolean).join(', ')}</span>
            </label>
          ))}
        </fieldset>
      )}
      <Segmented
        label={t('export.format')}
        value={format}
        onChange={setFormat}
        options={formats.map((f) => ({ value: f, label: t(`export.${f}`) }))}
      />
      <p>
        {t(
          scope === 'some' && format === 'json' ? 'export.json.some.text' : `export.${format}.text`,
        )}
      </p>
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
