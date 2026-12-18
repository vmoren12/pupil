import { useState } from 'react';
import { useLockEnabled, useStore } from '../../data/context';
import { t } from '../../i18n';
import { lockNow, restartOtherTabs } from '../../state/lock';
import { usePreferences } from '../../state/preferences';
import { showToast, trackSave } from '../../state/ui';
import { Button, Segmented, TextField } from '../../ui/controls';
import { ConfirmDialog, Section } from '../../ui/layout';

const MIN = 6;
const MINUTES = [5, 15, 30, 60, 0] as const;

type Task = 'enable' | 'change' | 'disable';

function PasswordDialog({ task, onClose }: { task: Task; onClose: () => void }) {
  const { lock } = useStore();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState<'wrong' | 'short' | 'different' | null>(null);
  const [busy, setBusy] = useState(false);
  const asksCurrent = task !== 'enable';
  const asksNext = task !== 'disable';

  const run = async () => {
    if (asksNext && next.length < MIN) {
      setProblem('short');
      return;
    }
    if (asksNext && next !== again) {
      setProblem('different');
      return;
    }
    setBusy(true);
    let valid = true;
    const ok = await trackSave('contrasenya', async () => {
      valid = !asksCurrent || (await lock.verify(current));
      if (!valid) return;
      if (asksNext) await lock.enable(next);
      else await lock.disable();
    });
    setBusy(false);
    if (!valid) {
      setProblem('wrong');
      return;
    }
    if (ok) {
      restartOtherTabs();
      showToast(t(`lock.${task}.done`));
    }
    onClose();
  };
  return (
    <ConfirmDialog
      title={t(`lock.${task}`)}
      confirm={t(busy ? 'lock.working' : `lock.${task}`)}
      danger={task === 'disable'}
      disabled={busy || (asksCurrent && !current) || (asksNext && !next)}
      onConfirm={() => void run()}
      onClose={onClose}
    >
      {asksCurrent && (
        <TextField
          type="password"
          autoComplete="current-password"
          label={t('lock.current')}
          error={problem === 'wrong' ? t('lock.wrong') : undefined}
          value={current}
          onChange={setCurrent}
        />
      )}
      {asksNext && (
        <>
          <TextField
            type="password"
            autoComplete="new-password"
            label={t('lock.new')}
            hint={t('lock.new.hint', { n: MIN })}
            error={problem === 'short' ? t('lock.short', { n: MIN }) : undefined}
            value={next}
            onChange={setNext}
          />
          <TextField
            type="password"
            autoComplete="new-password"
            label={t('lock.again')}
            error={problem === 'different' ? t('lock.different') : undefined}
            value={again}
            onChange={setAgain}
          />
          <p className="muted">{t('lock.warning')}</p>
        </>
      )}
      {task === 'disable' && <p className="muted">{t('lock.disable.text')}</p>}
    </ConfirmDialog>
  );
}

/** Contrasenya d'accés, que també xifra les dades del dispositiu. */
export function LockSection() {
  const enabled = useLockEnabled();
  const minutes = usePreferences((s) => s.lockMinutes);
  const [task, setTask] = useState<Task | null>(null);
  const start = (next: Task) => () => {
    setTask(next);
  };
  return (
    <Section title={t('lock.section')} icon="lock">
      <p className="muted">{t(enabled ? 'lock.on' : 'lock.off')}</p>
      {enabled === true && (
        <>
          <Segmented
            label={t('lock.after')}
            value={minutes}
            options={MINUTES.map((m) => ({
              value: m as number,
              label: m === 0 ? t('lock.never') : t('lock.minutes', { n: m }),
            }))}
            onChange={(value) => {
              usePreferences.setState({ lockMinutes: value });
            }}
          />
          <div className="actions">
            <Button icon="lock" onClick={lockNow}>
              {t('lock.now')}
            </Button>
            <Button icon="edit" onClick={start('change')}>
              {t('lock.change')}
            </Button>
            <Button icon="lock_open" onClick={start('disable')}>
              {t('lock.disable')}
            </Button>
          </div>
        </>
      )}
      {enabled === false && (
        <div className="actions">
          <Button icon="lock" onClick={start('enable')}>
            {t('lock.enable')}
          </Button>
        </div>
      )}
      {task && (
        <PasswordDialog
          task={task}
          onClose={() => {
            setTask(null);
          }}
        />
      )}
    </Section>
  );
}
