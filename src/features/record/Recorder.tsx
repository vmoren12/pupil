import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { useStore as useZustand } from 'zustand';
import { etogramRows } from '../../domain/marks';
import {
  closeFinishedTurns,
  createComment,
  effectiveAt,
  formatClock,
  intervalTiming,
  isPaused,
  modeOf,
  pause,
  plannedMs,
  resume,
  scheduledSubject,
} from '../../domain/session';
import type { BehaviorEvent, Id, Subject } from '../../domain/types';
import { t } from '../../i18n';
import { keepAwake, unlockAudio } from '../../state/alerts';
import { beat, now } from '../../state/clock';
import type { Recorder, RecorderState } from '../../state/recorder';
import { useUi } from '../../state/ui';
import { Button, IconButton, TextArea } from '../../ui/controls';
import { Etogram } from '../../ui/Etogram';
import { Icon } from '../../ui/Icon';
import { CodeTile } from '../../ui/layout';
import { useAlert, useElapsed } from './clock';
import { EventFields } from './EventFields';
import { EventHistory, HistoryNav } from './History';
import { typing, type Pad, type Panel } from './pad';
import { LastEventButton, MethodPad } from './pads';
import { Roster } from './Roster';

/** Amb una classe sencera seria il·legible i prendria el lloc dels botons. */
const MAX_ROWS = 24;
/** A partir d'aquí, les files s'aprimen perquè la línia de temps no creixi massa. */
const DENSE_ROWS = 12;
const CONTINUOUS_WINDOW = 120_000;
const INTERVAL_WINDOW = 20;

function Clock({ state }: { state: RecorderState }) {
  const { session } = state;
  const ms = useElapsed(session, 200);
  const planned = plannedMs(session.protocol.method);
  const over = planned !== null && ms >= planned;
  useAlert(over ? 1 : 0, session.protocol.alerts);
  return (
    <div className="clock">
      <span className="clock-time" role="timer" aria-label={t('record.clock')}>
        {formatClock(ms)}
      </span>
      {planned !== null && (
        <span className="clock-plan" role="status">
          {over ? t('record.over') : t('record.of', { time: formatClock(planned) })}
        </span>
      )}
      {planned !== null && (
        <div className="progress">
          <div style={{ '--done': Math.min(1, ms / planned) } as CSSProperties} />
        </div>
      )}
    </div>
  );
}

const share = (n: number) => `${String(n * 100)}%`;
/** La cinta arriba una mica més enllà del present: entre dues actualitzacions, s'hi pot avançar. */
const LEAD_MS = 1000;

/**
 * L'etograma que es va dibuixant mentre s'observa, com una cinta que passa per sota d'una línia fixa
 * al centre: el moment present. Els registres neixen a la línia i se'n van cap a l'esquerra; a la
 * dreta hi ha el temps que encara no ha passat. Hi cap tota la sessió i es pot desplaçar enrere;
 * mentre no s'hi toqui, segueix el present. Amb un registre obert als detalls, el ressalta (la resta
 * perd el color) i el porta al centre.
 *
 * El contingut es redibuixa deu cops per segon, però la cinta es mou a cada fotograma: el
 * desplaçament fa els píxels sencers i una translació, la resta. Així llisca sense salts.
 */
function Live({
  state,
  subjects,
  selected,
  onSelect,
}: {
  state: RecorderState;
  subjects: Subject[];
  selected?: BehaviorEvent | undefined;
  onSelect?: ((id: Id) => void) | undefined;
}) {
  const { session } = state;
  const ms = useElapsed(session, 100);
  const timing = intervalTiming(session.protocol.method);
  const window = timing ? timing.cycleMs * INTERVAL_WINDOW : CONTINUOUS_WINDOW;
  // Mitja finestra abans del començament i mitja després del present: així el present queda al mig.
  const half = window / 2;
  const from = -half;
  const span = ms + window + LEAD_MS;
  const rows = etogramRows(state, subjects, ms);
  const frame = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const tape = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  /** Hi ha un dit, el ratolí o el teclat a sobre: si la cinta es desplaça, ho fa la persona. */
  const held = useRef(false);
  const release = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Quan la persona ha tocat la cinta per última vegada: un gest encara pot fer-la córrer una estona. */
  const touched = useRef(-Infinity);
  const [behind, setBehind] = useState(false);
  const shown = useRef<Id | null>(null);
  const selectedId = selected?.id ?? null;
  const startMs = selected?.startMs ?? 0;

  /** Desplaçament que deixa al centre el present d'ara mateix, no el de l'últim dibuix. */
  const target = useCallback(() => {
    const el = box.current;
    if (!el) return 0;
    const live = effectiveAt(session, Math.max(now(), session.pauses.at(-1)?.endedAt ?? 0));
    return (live / window) * el.clientWidth;
  }, [session, window]);
  const place = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const x = target();
    el.scrollLeft = Math.floor(x);
    const rest = Math.min(x - el.scrollLeft, 40);
    if (tape.current)
      tape.current.style.transform = rest > 0 ? `translateX(${String(-rest)}px)` : '';
  }, [target]);
  const leave = useCallback(() => {
    following.current = false;
    if (tape.current) tape.current.style.transform = '';
    setBehind(true);
  }, []);
  const rejoin = useCallback(() => {
    following.current = true;
    setBehind(false);
    place();
  }, [place]);

  useEffect(() => {
    let id = 0;
    const tick = () => {
      // Amb el dit o el ratolí a sobre, s'espera: si la persona arrossega, no se li treu la cinta.
      if (following.current && !held.current) place();
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(release.current);
    };
  }, [place]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // La línia fixa fa l'alçada de la cinta, sense la barra de desplaçament.
    frame.current?.style.setProperty('--tape', `${String(el.clientHeight)}px`);
    if (selectedId !== shown.current) {
      shown.current = selectedId;
      // En tancar els detalls, es torna al moment present. L'estat depèn del desplaçament, que
      // només es pot llegir un cop dibuixat.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (selectedId === null) rejoin();
      else {
        const x = ((startMs - from) / span) * el.scrollWidth;
        if (x < el.scrollLeft + 16 || x > el.scrollLeft + el.clientWidth - 16) {
          leave();
          el.scrollLeft = x - el.clientWidth / 2;
        }
        return;
      }
    }
    if (following.current && !held.current) place();
  });

  /** En deixar anar la cinta: si s'ha tornat fins al present, el torna a seguir. */
  const letGo = () => {
    held.current = false;
    touched.current = performance.now();
    const el = box.current;
    if (el && !following.current && el.scrollLeft >= target() - 8) rejoin();
  };
  /** La roda i el teclat no tenen final: es dona per acabat quan fa una estona que no hi ha res. */
  const nudge = () => {
    held.current = true;
    touched.current = performance.now();
    clearTimeout(release.current);
    release.current = globalThis.setTimeout(letGo, 400);
  };

  if (rows.length === 0 || rows.length > MAX_ROWS) return null;
  const present = (ms - from) / span;
  return (
    <div className="live" ref={frame} data-dense={rows.length > DENSE_ROWS || undefined}>
      {/* Els gestos només serveixen per saber si la persona desplaça la cinta. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        ref={box}
        className="live-scroll"
        // Es pot desplaçar amb el teclat.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        role="region"
        aria-label={t('record.live')}
        onScroll={(e) => {
          // Deixa de seguir el present quan la persona porta la cinta cap enrere (també amb l'impuls
          // d'un gest just acabat). El que fa el navegador sol, com quan el plafó de detalls
          // estreny la cinta, no compta.
          const byHand = held.current || performance.now() - touched.current < 1500;
          if (byHand && following.current && e.currentTarget.scrollLeft < target() - 8) leave();
        }}
        onPointerDown={() => {
          held.current = true;
          // Si s'arrossega la barra de desplaçament, el botó es deixa anar fora de la cinta.
          globalThis.addEventListener('pointerup', letGo, { once: true });
        }}
        onTouchStart={() => {
          held.current = true;
        }}
        onTouchEnd={letGo}
        onTouchCancel={letGo}
        // La roda i el teclat desplacen amb una animació, que la cinta aturaria si encara seguís el
        // present: cap enrere, el deixa de seguir de seguida.
        onWheel={(e) => {
          nudge();
          if (e.deltaX < 0 || (e.shiftKey && e.deltaY < 0)) leave();
        }}
        onKeyDown={(e) => {
          nudge();
          if (['ArrowLeft', 'PageUp', 'Home'].includes(e.key)) leave();
        }}
      >
        <div ref={tape} className="live-tape" style={{ width: share(span / window) }}>
          <Etogram
            mini
            axis
            label={t('record.live')}
            rows={rows}
            from={from}
            to={ms + half + LEAD_MS}
            tickSpan={window}
            selectedId={selectedId}
            {...(onSelect ? { onSelect } : {})}
          />
          <div className="live-blank" style={{ width: share(half / span) }} />
          {behind && (
            <>
              <div className="live-blank live-future" style={{ left: share(present) }} />
              <div className="live-now" style={{ left: share(present) }} />
            </>
          )}
        </div>
      </div>
      {/*
       * Mentre segueix el present, la línia i el futur no van amb la cinta sinó quiets al centre, i
       * és la cinta la que hi llisca per sota.
       */}
      {!behind && (
        <>
          <div className="live-blank live-future live-fixed" />
          <div className="live-now live-fixed" />
        </>
      )}
      {behind && (
        <div className="live-present">
          <IconButton icon="arrow_forward" label={t('record.live.present')} onClick={rejoin} />
        </div>
      )}
    </div>
  );
}

function SubjectBar({
  subjects,
  value,
  onChange,
}: {
  subjects: Subject[];
  value: Id | null;
  onChange: (id: Id) => void;
}) {
  return (
    <Roster label={t('record.subject')} size={subjects.length} current={value}>
      {subjects.map((s) => (
        <button
          key={s.id}
          type="button"
          className="roster-item"
          data-id={s.id}
          aria-pressed={s.id === value}
          onClick={() => {
            onChange(s.id);
          }}
        >
          {s.code}
        </button>
      ))}
    </Roster>
  );
}

/** Focal per torns: diu qui toca, avisa del canvi i tanca els estats del torn anterior. */
function Turn({ pad }: { pad: Pad }) {
  const { recorder, state, subjects } = pad;
  const { session } = state;
  const { method } = session.protocol;
  const ms = useElapsed(session, 250);
  const turnMs = method.id === 'focalRotation' ? method.params.turnMinutes * 60_000 : 1;
  const turn = Math.floor(ms / turnMs);
  useAlert(turn, session.protocol.alerts);
  useEffect(() => {
    const changes = closeFinishedTurns(recorder.state.getState(), turnMs, turn * turnMs);
    if (changes.length > 0) recorder.amend(changes);
  }, [recorder, turn, turnMs]);
  const now = scheduledSubject(session, subjects, ms);
  const next = scheduledSubject(session, subjects, (turn + 1) * turnMs);
  if (!now || !next) return null;
  return (
    <div className="turn" role="status">
      <Icon name="track_changes" />
      <strong>{now.subject.code}</strong>
      <span className="muted">
        {t('record.turn.next', {
          code: next.subject.code,
          time: formatClock(now.nextInMs + 999),
        })}
      </span>
    </div>
  );
}

function CommentPanel({
  atMs,
  onSave,
  onClose,
}: {
  atMs: number;
  onSave: (text: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => {
    box.current?.querySelector('textarea')?.focus();
  }, []);
  return (
    <form
      ref={box}
      className="panel-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onSave(text.trim());
        onClose();
      }}
    >
      <TextArea
        label={t('record.comment.at', { time: formatClock(atMs) })}
        value={text}
        onChange={setText}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            box.current?.requestSubmit();
          }
        }}
      />
      <Button type="submit" variant="primary" icon="check">
        {t('record.comment.save')}
      </Button>
    </form>
  );
}

export function RecorderView({
  recorder,
  subjects,
  title,
  trial = false,
  onFinish,
}: {
  recorder: Recorder;
  subjects: Subject[];
  title: string;
  trial?: boolean;
  onFinish: (at: number) => void;
}) {
  const state = useZustand(recorder.state);
  const { session, events, done } = state;
  const { protocol } = session;
  const mode = modeOf(protocol.method.id);
  const paused = isPaused(session);
  const rotation = protocol.method.id === 'focalRotation';
  const [panel, setPanel] = useState<Panel | null>(null);
  const [chosen, setChosen] = useState<Id | null>(subjects[0]?.id ?? null);
  const [finishing, setFinishing] = useState(false);
  // L'historial dels detalls comença plegat; si s'obre, ho continua mentre dura la sessió.
  const [logOpen, setLogOpen] = useState(false);

  useEffect(() => {
    document.title = `${title} - PUPIL`;
  }, [title]);
  useEffect(keepAwake, []);
  // Cap avís d'una altra pantalla no ha de distreure mentre s'observa.
  useEffect(() => {
    useUi.setState({ toast: null });
  }, []);
  useEffect(() => {
    if (trial) return;
    beat(session.id);
    const timer = setInterval(() => {
      beat(session.id);
    }, 2000);
    return () => {
      clearInterval(timer);
    };
  }, [trial, session.id]);

  const togglePause = useCallback(() => {
    unlockAudio();
    const at = now();
    void recorder.saveSession((s) => (isPaused(s) ? resume(s, at) : pause(s, at)));
  }, [recorder]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing(e.target)) {
        e.preventDefault();
        recorder.undo();
      } else if (e.key === 'Escape') setPanel(null);
      else if (e.key === ' ' && !e.repeat && !typing(e.target)) {
        // Amb el focus del teclat en un botó, l'espai el prem; si no, atura el rellotge.
        if (e.target instanceof HTMLElement && e.target.matches('button:focus-visible')) return;
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [recorder, togglePause]);

  const timeAt = useCallback(
    (at: number) => effectiveAt(recorder.state.getState().session, at),
    [recorder],
  );
  const turnId = useTurnSubject(state, subjects, rotation);
  const pad: Pad = {
    recorder,
    state,
    subjects,
    subjectId: rotation ? turnId : chosen,
    paused,
    timeAt,
    openPanel: setPanel,
  };
  const picks =
    subjects.length > 1 && !rotation && protocol.method.id !== 'comparison' && mode !== 'scan';
  const event = panel?.kind === 'event' ? events.find((e) => e.id === panel.id) : undefined;
  const eventCode = protocol.codes.find((c) => c.id === event?.codeId);
  const last = done.at(-1);

  return (
    // Els botons no prenen el focus amb el ratolí: es pot marcar sense deixar d'escriure.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <main
      className="recorder"
      data-mode={mode}
      onMouseDown={(e) => {
        if ((e.target as Element).closest('button')) e.preventDefault();
      }}
    >
      <header className="recorder-top">
        <div className="recorder-title">
          <h1>{title}</h1>
          {trial && (
            <p className="tag">
              <Icon name="visibility" />
              {t('record.trial')}
            </p>
          )}
        </div>
        <Clock state={state} />
        <div className="actions">
          <Button
            icon={paused ? 'play_arrow' : 'pause'}
            variant={paused ? 'primary' : 'secondary'}
            onClick={togglePause}
          >
            {t(paused ? 'record.resume' : 'record.pause')}
          </Button>
          <Button
            icon="stop_circle"
            disabled={finishing}
            onClick={() => {
              setFinishing(true);
              setPanel(null);
              onFinish(now());
            }}
          >
            {t('record.finish')}
          </Button>
        </div>
      </header>

      {mode !== 'rating' && (
        <Live
          state={state}
          subjects={subjects}
          selected={event}
          onSelect={
            mode === 'continuous' || mode === 'episodes'
              ? (id) => {
                  setPanel({ kind: 'event', id });
                }
              : undefined
          }
        />
      )}
      {/* Quan es desplaça, s'ha de poder fer també amb el teclat. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="recorder-body" tabIndex={0}>
        {paused && (
          <p className="paused" role="status">
            <Icon name="pause" />
            {t('record.paused')}
          </p>
        )}
        {rotation && <Turn pad={pad} />}
        {picks && <SubjectBar subjects={subjects} value={chosen} onChange={setChosen} />}
        <MethodPad pad={pad} />
      </div>

      {(event ?? panel?.kind === 'comment') && (
        <aside
          className="recorder-panel"
          aria-label={t(event ? 'record.details' : 'record.comment')}
        >
          <div className="panel-head">
            {event && eventCode && <CodeTile code={eventCode} />}
            <strong>
              {event ? (eventCode?.name ?? t('record.episode')) : t('record.comment')}
            </strong>
            {event && <span className="muted">{formatClock(event.startMs)}</span>}
            <IconButton
              icon="close"
              label={t('common.close')}
              onClick={() => {
                setPanel(null);
              }}
            />
          </div>
          {event ? (
            <>
              <HistoryNav
                events={events}
                selectedId={event.id}
                onSelect={(id) => {
                  setPanel({ kind: 'event', id });
                }}
              />
              <EventFields
                key={event.id}
                protocol={protocol}
                event={event}
                delay={400}
                onChange={(patch) => {
                  const current = recorder.state.getState().events.find((e) => e.id === event.id);
                  if (current)
                    recorder.amend([
                      { kind: 'event', before: current, after: { ...current, ...patch(current) } },
                    ]);
                }}
              />
              <EventHistory
                protocol={protocol}
                events={events}
                subjects={subjects}
                selectedId={event.id}
                onSelect={(id) => {
                  setPanel({ kind: 'event', id });
                }}
                open={logOpen}
                onToggle={() => {
                  setLogOpen((o) => !o);
                }}
              />
            </>
          ) : (
            panel?.kind === 'comment' && (
              <CommentPanel
                key={panel.atMs}
                atMs={panel.atMs}
                onSave={(text) => {
                  const after = createComment(session.id, panel.atMs, text);
                  recorder.commit([{ kind: 'comment', before: null, after }], t('record.comment'));
                }}
                onClose={() => {
                  setPanel(null);
                }}
              />
            )
          )}
        </aside>
      )}

      <footer className="recorder-foot">
        <Button icon="undo" disabled={!last} onClick={recorder.undo}>
          {t('common.undo')}
          {last && <small>{last.label}</small>}
        </Button>
        {(mode === 'continuous' || mode === 'episodes') && (
          <LastEventButton pad={pad} openId={event?.id ?? null} />
        )}
        <Button
          icon="add_comment"
          onClick={() => {
            setPanel({ kind: 'comment', atMs: timeAt(now()) });
          }}
        >
          {t('record.comment')}
        </Button>
      </footer>
    </main>
  );
}

function useTurnSubject(state: RecorderState, subjects: Subject[], active: boolean): Id | null {
  const ms = useElapsed(state.session, active ? 250 : 60_000);
  return active ? (scheduledSubject(state.session, subjects, ms)?.subject.id ?? null) : null;
}
