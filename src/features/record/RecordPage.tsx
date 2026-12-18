import { useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Banners, Toasts } from '../../app/Shell';
import { useBundle, useCase, useProtocol, useStore, useSubjects } from '../../data/context';
import {
  effectiveAt,
  formatClock,
  isPaused,
  recoverGap,
  type SessionBundle,
} from '../../domain/session';
import type { Protocol, Subject } from '../../domain/types';
import { formatMoment, t } from '../../i18n';
import { lastBeat, now } from '../../state/clock';
import { createRecorder, type Recorder } from '../../state/recorder';
import { showToast } from '../../state/ui';
import { Button } from '../../ui/controls';
import { Loading, NotFound } from '../../ui/layout';
import { continueSession, finishSession, trialBundle } from './finish';
import { RecorderView } from './Recorder';

/** Més estona que això sense batec vol dir que l'app s'ha tancat a mitja sessió. */
const INTERRUPTED_MS = 10_000;

function lastSeen({ session, events }: SessionBundle): number {
  return Math.max(lastBeat(session.id) ?? 0, session.startedAt, ...events.map((e) => e.at));
}

function Interrupted({
  recorder,
  seen,
  title,
  onContinue,
  onFinish,
}: {
  recorder: Recorder;
  seen: number;
  title: string;
  onContinue: () => void;
  onFinish: (at: number) => void;
}) {
  const { session } = recorder.state.getState();
  return (
    <main className="interrupted">
      <h1>{t('record.interrupted')}</h1>
      <p>
        {t('record.interrupted.text', {
          name: title,
          date: formatMoment(seen),
          time: formatClock(effectiveAt(session, seen)),
        })}
      </p>
      <p className="muted">{t('record.interrupted.gap')}</p>
      <div className="actions">
        <Button
          variant="primary"
          icon="play_arrow"
          onClick={() => {
            void recorder
              .saveSession((s) => recoverGap(s, seen, now()))
              .then((saved) => {
                if (saved) onContinue();
              });
          }}
        >
          {t('record.interrupted.continue')}
        </Button>
        <Button
          icon="stop_circle"
          onClick={() => {
            onFinish(seen);
          }}
        >
          {t('record.interrupted.finish')}
        </Button>
      </div>
    </main>
  );
}

function LiveSession({ initial, subjects }: { initial: SessionBundle; subjects: Subject[] }) {
  const store = useStore();
  const navigate = useNavigate();
  const entity = useCase(initial.session.caseId);
  const [recorder] = useState(() => createRecorder(initial, store));
  const [running] = useState(initial.session.status === 'running');
  const [interrupted, setInterrupted] = useState(() => {
    const seen = lastSeen(initial);
    return !isPaused(initial.session) && now() - seen > INTERRUPTED_MS ? seen : null;
  });
  const { id } = initial.session;
  if (!running) return <Navigate to={`/sessions/${id}`} replace />;
  if (entity === undefined) return <Loading />;
  const title = entity?.name ?? t('case.untitled');

  const finish = async (at: number) => {
    if (!(await finishSession(recorder, subjects, at))) return;
    void navigate(`/sessions/${id}`, { replace: true });
    showToast(t('record.finished'), {
      label: t('session.continue'),
      run: () =>
        void continueSession(store, id).then((ok) => {
          if (ok) void navigate(`/registre/${id}`);
        }),
    });
  };

  return interrupted === null ? (
    <RecorderView
      recorder={recorder}
      subjects={subjects}
      title={title}
      onFinish={(at) => void finish(at)}
    />
  ) : (
    <Interrupted
      recorder={recorder}
      seen={interrupted}
      title={title}
      onContinue={() => {
        setInterrupted(null);
      }}
      onFinish={(at) => void finish(at)}
    />
  );
}

/** El registre va fora de la navegació, però els avisos de desament hi han de sortir igual. */
function FullScreen({ children }: { children: ReactNode }) {
  return (
    <div className="fullscreen">
      <Banners />
      {children}
      <Toasts />
    </div>
  );
}

function Session({ bundle }: { bundle: SessionBundle }) {
  const all = useSubjects(bundle.session.caseId);
  const [first] = useState(bundle);
  if (!all) return <Loading />;
  const subjects = first.session.subjectIds.flatMap((id) => all.find((s) => s.id === id) ?? []);
  return <LiveSession initial={first} subjects={subjects} />;
}

export function RecordPage() {
  const { id = '' } = useParams();
  const bundle = useBundle(id);
  return (
    <FullScreen>
      {bundle === undefined ? (
        <Loading />
      ) : bundle === null ? (
        <main className="interrupted">
          <NotFound />
        </main>
      ) : (
        <Session key={id} bundle={bundle} />
      )}
    </FullScreen>
  );
}

function Trial({ protocol }: { protocol: Protocol }) {
  const navigate = useNavigate();
  const [{ recorder, subjects }] = useState(() => {
    const trial = trialBundle(protocol, now());
    return { recorder: createRecorder(trial.bundle, null), subjects: trial.subjects };
  });
  return (
    <RecorderView
      trial
      recorder={recorder}
      subjects={subjects}
      title={protocol.name}
      onFinish={() => {
        void navigate(`/protocols/${protocol.id}`, { replace: true });
        showToast(t('record.trial.done'));
      }}
    />
  );
}

/** Prova d'un protocol abans de fer-lo servir: no es desa res. */
export function TrialPage() {
  const { id = '' } = useParams();
  const protocol = useProtocol(id);
  return (
    <FullScreen>
      {protocol === undefined ? (
        <Loading />
      ) : protocol === null ? (
        <main className="interrupted">
          <NotFound />
        </main>
      ) : (
        <Trial key={id} protocol={protocol} />
      )}
    </FullScreen>
  );
}
