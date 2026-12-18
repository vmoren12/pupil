import { useRef, useState } from 'react';
import { BackupError, readBackup, type BackupProblem } from '../../data/backup';
import { useStore } from '../../data/context';
import { t, tn } from '../../i18n';
import { showToast, trackSave } from '../../state/ui';
import { Button, Segmented, TextField } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { ConfirmDialog } from '../../ui/layout';

type Content = Awaited<ReturnType<typeof readBackup>>;

/** Obre una còpia o un cas exportat. Amb `canReplace`, també es pot substituir tot el que hi ha. */
export function RestoreButton({
  label,
  canReplace = false,
}: {
  label: string;
  canReplace?: boolean;
}) {
  const store = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [opening, setOpening] = useState('');
  const [problem, setProblem] = useState<BackupProblem | null>(null);
  const [content, setContent] = useState<Content | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');

  const reset = () => {
    setFile(null);
    setOpening('');
    setProblem(null);
    setContent(null);
    setMode('merge');
    if (input.current) input.current.value = '';
  };
  const open = async (text: string, secret: string) => {
    setBusy(true);
    try {
      setContent(await readBackup(text, secret, store.backup.version));
      setProblem(null);
    } catch (e) {
      if (!(e instanceof BackupError)) throw e;
      setProblem(e.problem);
    } finally {
      setBusy(false);
    }
  };
  const restore = async () => {
    if (!content) return;
    const { data } = content;
    reset();
    if (await trackSave('restore', () => store.backup.write(data, mode)))
      showToast(t('backup.restored'));
  };
  const needsPassword = problem === 'needsPassword' || problem === 'wrongPassword';

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="visually-hidden"
        tabIndex={-1}
        aria-label={t('backup.file')}
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          if (!chosen) return;
          void chosen.text().then((text) => {
            setFile({ name: chosen.name, text });
            return open(text, '');
          });
        }}
      />
      <Button
        icon="upload"
        disabled={busy}
        onClick={() => {
          input.current?.click();
        }}
      >
        {label}
      </Button>
      {file && problem && !needsPassword && (
        <p className="message message-error" role="alert">
          <Icon name="error" />
          <span>{t(`backup.problem.${problem as 'invalid'}`, { name: file.name })}</span>
        </p>
      )}
      {file && needsPassword && (
        <ConfirmDialog
          danger={false}
          title={t('backup.locked')}
          confirm={t('backup.open')}
          disabled={!opening || busy}
          onClose={reset}
          onConfirm={() => void open(file.text, opening)}
        >
          <TextField
            type="password"
            autoComplete="off"
            label={t('backup.password.ask')}
            value={opening}
            onChange={setOpening}
            error={problem === 'wrongPassword' ? t('backup.problem.wrongPassword') : undefined}
          />
        </ConfirmDialog>
      )}
      {content && (
        <ConfirmDialog
          danger={mode === 'replace'}
          title={label}
          confirm={t(mode === 'replace' ? 'backup.replace' : 'backup.merge')}
          onClose={reset}
          onConfirm={() => void restore()}
        >
          <p>
            {t('backup.content', {
              cases: tn('cases.count', content.cases),
              sessions: tn('cases.sessions', content.sessions),
            })}
          </p>
          {canReplace && (
            <Segmented
              label={t('backup.mode')}
              value={mode}
              onChange={setMode}
              options={[
                { value: 'merge', label: t('backup.merge') },
                { value: 'replace', label: t('backup.replace') },
              ]}
            />
          )}
          <p className="muted">{t(`backup.${mode}.text`)}</p>
        </ConfirmDialog>
      )}
    </>
  );
}
