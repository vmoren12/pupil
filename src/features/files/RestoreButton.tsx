import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BackupError, readBackup, type BackupProblem } from '../../data/backup';
import { casesIn, intoCase } from '../../data/combine';
import { useCases, useStore } from '../../data/context';
import type { Id } from '../../domain/types';
import { t, tn } from '../../i18n';
import { showToast, trackSave } from '../../state/ui';
import { Button, Segmented, TextField } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { ConfirmDialog } from '../../ui/layout';
import { Select } from '../../ui/Select';

type Content = Awaited<ReturnType<typeof readBackup>>;
const NEW = '';

/**
 * Obre una còpia o un cas exportat. Amb `canReplace`, també es pot substituir tot el que hi ha.
 * Si el cas del fitxer no és en aquest dispositiu, les sessions es poden afegir a un cas que sí
 * que hi és: així s'ajunten observacions fetes per separat en dos dispositius.
 */
export function RestoreButton({
  label,
  canReplace = false,
  target,
}: {
  label: string;
  canReplace?: boolean;
  /** Cas on es proposa afegir les sessions d'un cas que no hi és. */
  target?: Id;
}) {
  const store = useStore();
  const navigate = useNavigate();
  const local = useCases();
  const [into, setInto] = useState<Id>(NEW);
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
    setInto(NEW);
    if (input.current) input.current.value = '';
  };
  /** El cas que porta el fitxer, si en porta un de sol que aquí no hi és. */
  const foreign = (data: Content['data']) => {
    const incoming = casesIn(data);
    const [only] = incoming;
    if (canReplace || incoming.length !== 1 || !only) return null;
    return local?.some((c) => c.id === only.id) ? null : only;
  };
  const open = async (text: string, secret: string) => {
    setBusy(true);
    try {
      const read = await readBackup(text, secret, store.backup.version);
      const other = foreign(read.data);
      const sameName = local?.find(
        (c) => other && c.name.trim().toLowerCase() === other.name.trim().toLowerCase(),
      );
      setInto(other ? (target ?? sameName?.id ?? NEW) : NEW);
      setContent(read);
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
    const other = foreign(content.data);
    const destination = other && into !== NEW ? local?.find((c) => c.id === into) : undefined;
    const { data } = content;
    reset();
    const ok = await trackSave('restore', async () => {
      if (!other || !destination) return store.backup.write(data, mode);
      const [subjects, phases] = await Promise.all([
        store.subjects.listByCase(destination.id),
        store.phases.listByCase(destination.id),
      ]);
      return store.backup.write(
        intoCase(data, other.id, { caseId: destination.id, subjects, phases }),
        'merge',
      );
    });
    if (!ok) return;
    const caseId = destination?.id ?? (casesIn(data).length === 1 ? casesIn(data)[0]?.id : null);
    showToast(
      destination
        ? t('importCase.added', { name: destination.name || t('case.untitled') })
        : t('backup.restored'),
      caseId
        ? { label: t('importCase.show'), run: () => void navigate(`/casos/${caseId}`) }
        : undefined,
    );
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
          confirm={t(
            mode === 'replace'
              ? 'backup.replace'
              : canReplace
                ? 'backup.merge'
                : 'importCase.confirm',
          )}
          onClose={reset}
          onConfirm={() => void restore()}
        >
          <p>
            {t('backup.content', {
              cases: tn('cases.count', content.cases),
              sessions: tn('cases.sessions', content.sessions),
            })}
          </p>
          {(() => {
            const other = foreign(content.data);
            if (!other) return null;
            return (
              <>
                <Select
                  label={t('importCase.into')}
                  value={into}
                  onChange={setInto}
                  options={[
                    {
                      value: NEW,
                      label: t('importCase.new', { name: other.name || t('case.untitled') }),
                    },
                    ...(local ?? []).map((c) => ({
                      value: c.id,
                      label: c.name || t('case.untitled'),
                    })),
                  ]}
                />
                <p className="muted">
                  {t(into === NEW ? 'importCase.new.text' : 'importCase.into.text')}
                </p>
              </>
            );
          })()}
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
          {!foreign(content.data) && <p className="muted">{t(`backup.${mode}.text`)}</p>}
        </ConfirmDialog>
      )}
    </>
  );
}
