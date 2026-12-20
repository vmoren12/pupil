import { useState, type CSSProperties, type ReactNode } from 'react';
import { inkOn } from '../../domain/palette';
import {
  comparisonSubject,
  createEvent,
  editInterval,
  findInterval,
  formatClock,
  intervalTiming,
  isOpen,
  markIndex,
  shuffle,
  tapCode,
  toggleInInterval,
  type IntervalTiming,
} from '../../domain/session';
import type { BehaviorCode, BehaviorEvent, Id, IntervalRecord, Session } from '../../domain/types';
import { t } from '../../i18n';
import { now } from '../../state/clock';
import { Button, IconButton, Segmented } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { CodeTile } from '../../ui/layout';
import { CodeButton } from './CodeButton';
import { useAlert, useElapsed } from './clock';
import { detailsSummary } from './History';
import { createdEvent, useCodeKeys, type Pad } from './pad';
import { Roster } from './Roster';

function OpenFor({ session, since }: { session: Session; since: number }) {
  return <>{formatClock(useElapsed(session, 500) - since)}</>;
}

/** Codis agrupats: els grups donen ordre a la graella quan n'hi ha. */
function CodeGrid({
  codes,
  groups,
  children,
}: {
  codes: BehaviorCode[];
  groups: { id: Id; name: string }[];
  children: (code: BehaviorCode) => ReactNode;
}) {
  const used = groups.filter((g) => codes.some((c) => c.groupId === g.id));
  const loose = codes.filter((c) => !used.some((g) => g.id === c.groupId));
  const grid = (list: BehaviorCode[]) => <div className="code-grid">{list.map(children)}</div>;
  return (
    <>
      {used.map((g) => (
        <section key={g.id} className="code-group" aria-label={g.name}>
          <h2>{g.name}</h2>
          {grid(codes.filter((c) => c.groupId === g.id))}
        </section>
      ))}
      {loose.length > 0 && grid(loose)}
    </>
  );
}

// ---------- Registre continu i ABC ----------

function EpisodeList({ pad, events }: { pad: Pad; events: BehaviorEvent[] }) {
  const { protocol } = pad.state.session;
  return (
    <ul className="episodes">
      {[...events].reverse().map((e) => {
        const code = protocol.codes.find((c) => c.id === e.codeId);
        return (
          <li key={e.id}>
            <button
              type="button"
              className="episode"
              onClick={() => {
                pad.openPanel({ kind: 'event', id: e.id });
              }}
            >
              <span className="muted">{formatClock(e.startMs)}</span>
              {code && <CodeTile code={code} />}
              <span>{detailsSummary(protocol, e) || t('record.episode.pending')}</span>
              <Icon name="edit" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function ContinuousPad({ pad, episodes = false }: { pad: Pad; episodes?: boolean }) {
  const { recorder, state, subjectId, paused } = pad;
  const { protocol } = state.session;
  const mine = state.events.filter((e) => e.subjectId === subjectId);

  const tap = (code: BehaviorCode, at: number, details: boolean) => {
    const current = recorder.state.getState();
    const open = current.events.find(
      (e) => e.codeId === code.id && e.subjectId === subjectId && isOpen(e, protocol),
    );
    // Mantenir premut un estat obert en mostra els detalls, però no el tanca.
    if (details && open) {
      pad.openPanel({ kind: 'event', id: open.id });
      return;
    }
    const changes = tapCode(current, code, subjectId, pad.timeAt(at));
    recorder.commit(changes, code.name);
    const created = createdEvent(changes);
    if ((details || episodes) && created) pad.openPanel({ kind: 'event', id: created.id });
  };
  useCodeKeys(protocol.codes, !paused, (code) => {
    tap(code, now(), false);
  });

  return (
    <>
      <CodeGrid codes={protocol.codes} groups={protocol.groups}>
        {(code) => {
          const own = mine.filter((e) => e.codeId === code.id);
          const open = own.find((e) => isOpen(e, protocol));
          return (
            <CodeButton
              key={code.id}
              code={code}
              pressed={code.kind === 'state' ? open !== undefined : undefined}
              lasting={code.kind === 'state'}
              disabled={paused}
              status={open ? <OpenFor session={state.session} since={open.startMs} /> : own.length}
              onTap={(at) => {
                tap(code, at, false);
              }}
              onHold={(at) => {
                tap(code, at, true);
              }}
            />
          );
        }}
      </CodeGrid>
      {episodes && <EpisodeList pad={pad} events={mine} />}
    </>
  );
}

export function NarrativePad({ pad }: { pad: Pad }) {
  const { recorder, state, subjectId, paused } = pad;
  const mine = state.events.filter((e) => e.subjectId === subjectId);
  return (
    <>
      <button
        type="button"
        className="episode-new"
        disabled={paused}
        onClick={() => {
          const startMs = pad.timeAt(now());
          const created = createEvent(state.session, { subjectId, startMs });
          recorder.commit([{ kind: 'event', before: null, after: created }], t('record.episode'));
          pad.openPanel({ kind: 'event', id: created.id });
        }}
      >
        <Icon name="add" />
        {t('record.episode.new')}
      </button>
      {mine.length === 0 && <p className="pad-hint">{t('record.episode.hint')}</p>}
      <EpisodeList pad={pad} events={mine} />
    </>
  );
}

// ---------- Intervals ----------

/** Interval en curs, avís de canvi i navegació enrere per corregir-ne un d'anterior. */
function useIntervals(pad: Pad, timing: IntervalTiming) {
  const { session } = pad.state;
  const ms = useElapsed(session, 200);
  const into = ms % timing.cycleMs;
  const observing = into < timing.observeMs;
  const gap = timing.cycleMs > timing.observeMs;
  useAlert(
    Math.floor(ms / timing.cycleMs) * (gap ? 2 : 1) + (observing ? 0 : 1),
    session.protocol.alerts,
  );
  const latest = markIndex(timing, ms);
  const [view, setView] = useState<{ index: number; latest: number } | null>(null);
  // Quan canvia l'interval, es torna sempre al que toca ara.
  const index = view?.latest === latest ? view.index : latest;
  return {
    ms,
    index,
    latest,
    observing,
    leftMs: observing ? timing.observeMs - into : timing.cycleMs - into,
    progress: observing ? into / timing.observeMs : 1,
    over: timing.count !== null && ms >= timing.count * timing.cycleMs,
    go: (next: number) => {
      setView({ index: next, latest });
    },
  };
}
type Intervals = ReturnType<typeof useIntervals>;

function IntervalHeader({
  timing,
  at,
  children,
}: {
  timing: IntervalTiming;
  at: Intervals;
  children?: ReactNode;
}) {
  const n = at.index + 1;
  return (
    <div className="interval">
      <div className="interval-head">
        <IconButton
          icon="arrow_back"
          label={t('record.interval.previous')}
          disabled={at.index <= 0}
          onClick={() => {
            at.go(at.index - 1);
          }}
        />
        <p className="interval-title">
          {at.index < 0
            ? t('record.interval.first')
            : timing.count === null
              ? t('record.interval', { n })
              : t('record.interval.of', { n, total: timing.count })}
          {children}
        </p>
        <IconButton
          icon="arrow_forward"
          label={t('record.interval.next')}
          disabled={at.index >= at.latest}
          onClick={() => {
            at.go(at.index + 1);
          }}
        />
      </div>
      {!at.over && (
        <div className="interval-clock">
          <div className="progress">
            <div style={{ '--done': at.progress } as CSSProperties} />
          </div>
          <span>
            {t(at.observing ? 'record.interval.left' : 'record.interval.recording', {
              time: formatClock(at.leftMs + 999),
            })}
          </span>
        </div>
      )}
    </div>
  );
}

export function IntervalPad({ pad, timing }: { pad: Pad; timing: IntervalTiming }) {
  const { recorder, state, subjects, paused } = pad;
  const { protocol } = state.session;
  const at = useIntervals(pad, timing);
  const target = comparisonSubject(protocol.method, subjects, Math.max(0, at.index));
  const subjectId = target?.id ?? pad.subjectId;
  const record = findInterval(state.intervals, subjectId, at.index);
  const blocked = paused || at.index < 0;

  const edit = (patch: (r: IntervalRecord) => Partial<IntervalRecord>, label: string) => {
    if (at.index >= 0)
      recorder.commit([editInterval(recorder.state.getState(), subjectId, at.index, patch)], label);
  };
  const toggle = (code: BehaviorCode) => {
    edit(toggleInInterval(protocol, code, false), code.name);
  };
  useCodeKeys(protocol.codes, !blocked, toggle);

  return (
    <>
      <IntervalHeader timing={timing} at={at}>
        {target && <strong>{target.code}</strong>}
      </IntervalHeader>
      <p className="pad-hint">
        {at.index >= 0 && t(`record.ask.${protocol.method.id as 'momentary'}`)}
      </p>
      <CodeGrid codes={protocol.codes} groups={protocol.groups}>
        {(code) => {
          const on = record?.codeIds.includes(code.id) ?? false;
          return (
            <CodeButton
              key={code.id}
              code={code}
              pressed={on}
              disabled={blocked}
              status={on && <Icon name="check" />}
              onTap={() => {
                toggle(code);
              }}
            />
          );
        }}
      </CodeGrid>
      <div className="pad-extra">
        <NoneButton
          disabled={blocked}
          pressed={record !== undefined && !record.discarded && record.codeIds.length === 0}
          label={t('record.none')}
          onClick={() => {
            edit(() => ({ codeIds: [], discarded: false }), t('record.none'));
          }}
        />
        <DiscardButton
          disabled={blocked}
          pressed={record?.discarded ?? false}
          onClick={() => {
            edit((r) => ({ codeIds: [], discarded: !r.discarded }), t('record.discard'));
          }}
        />
      </div>
    </>
  );
}

interface ToggleProps {
  pressed: boolean;
  disabled: boolean;
  onClick: () => void;
}
function NoneButton({ pressed, label, ...rest }: ToggleProps & { label: string }) {
  return (
    <button type="button" className="pad-toggle" aria-pressed={pressed} {...rest}>
      <Icon name={pressed ? 'check' : 'remove'} />
      {label}
    </button>
  );
}
function DiscardButton({ pressed, ...rest }: ToggleProps) {
  return (
    <button type="button" className="pad-toggle" aria-pressed={pressed} {...rest}>
      <Icon name="block" />
      {t('record.discard')}
    </button>
  );
}

/** Escombrat: un toc per alumne i es passa tot sol al següent. */
export function ScanPad({ pad, timing }: { pad: Pad; timing: IntervalTiming }) {
  const { recorder, state, subjects, paused } = pad;
  const { session } = state;
  const { protocol } = session;
  const at = useIntervals(pad, timing);
  const [picked, setPicked] = useState<{ index: number; id: Id } | null>(null);
  const order =
    protocol.method.id === 'scan' && protocol.method.params.order === 'random'
      ? shuffle(subjects, `${session.id}-${String(at.index)}`)
      : subjects;
  const recordOf = (id: Id) => findInterval(state.intervals, id, at.index);
  const current =
    picked?.index === at.index
      ? order.find((s) => s.id === picked.id)
      : order.find((s) => !recordOf(s.id));
  const blocked = paused || at.index < 0 || !current;

  const edit = (patch: (r: IntervalRecord) => Partial<IntervalRecord>, label: string) => {
    if (at.index < 0 || !current) return;
    recorder.commit([editInterval(recorder.state.getState(), current.id, at.index, patch)], label);
    setPicked(null);
  };
  const mark = (code: BehaviorCode) => {
    edit(toggleInInterval(protocol, code, true), `${current?.code ?? ''} ${code.name}`);
  };
  useCodeKeys(protocol.codes, !blocked, mark);

  return (
    <>
      <IntervalHeader timing={timing} at={at} />
      <Roster label={t('case.section.subjects')} size={order.length} current={current?.id ?? null}>
        {order.map((s) => {
          const record = recordOf(s.id);
          const code = protocol.codes.find((c) => record?.codeIds.includes(c.id));
          return (
            <button
              key={s.id}
              type="button"
              className="roster-item"
              data-id={s.id}
              aria-pressed={s === current}
              disabled={at.index < 0}
              style={code ? { backgroundColor: code.color, color: inkOn(code.color) } : undefined}
              onClick={() => {
                setPicked({ index: at.index, id: s.id });
              }}
            >
              {s.code}
              <small>{code?.abbreviation ?? (record ? '–' : ' ')}</small>
            </button>
          );
        })}
      </Roster>
      <p className="pad-ask" role="status">
        {at.index >= 0 &&
          (current ? t('record.scan.ask', { code: current.code }) : t('record.scan.done'))}
      </p>
      <CodeGrid codes={protocol.codes} groups={[]}>
        {(code) => {
          const on = current ? (recordOf(current.id)?.codeIds.includes(code.id) ?? false) : false;
          return (
            <CodeButton
              key={code.id}
              code={code}
              pressed={on}
              disabled={blocked}
              onTap={() => {
                mark(code);
              }}
            />
          );
        }}
      </CodeGrid>
      <div className="pad-extra">
        <DiscardButton
          disabled={blocked}
          pressed={false}
          onClick={() => {
            edit(() => ({ codeIds: [], discarded: true }), t('record.discard'));
          }}
        />
      </div>
    </>
  );
}

/** Mostreig de grup: quants alumnes fan la conducta en aquest instant. */
export function CountPad({ pad, timing }: { pad: Pad; timing: IntervalTiming }) {
  const { recorder, state, paused } = pad;
  const { protocol } = state.session;
  const at = useIntervals(pad, timing);
  const present = protocol.method.id === 'plaCheck' ? protocol.method.params.studentsPresent : 0;
  const record = findInterval(state.intervals, null, at.index);
  const blocked = paused || at.index < 0;

  const edit = (patch: (r: IntervalRecord) => Partial<IntervalRecord>, label: string) => {
    if (at.index >= 0)
      recorder.commit([editInterval(recorder.state.getState(), null, at.index, patch)], label);
  };
  const add = (code: BehaviorCode, delta: number) => {
    edit(
      (r) => ({
        discarded: false,
        counts: {
          ...r.counts,
          [code.id]: Math.min(present, Math.max(0, (r.counts[code.id] ?? 0) + delta)),
        },
      }),
      code.name,
    );
  };
  useCodeKeys(protocol.codes, !blocked, (code) => {
    add(code, 1);
  });

  return (
    <>
      <IntervalHeader timing={timing} at={at} />
      <p className="pad-hint">{at.index >= 0 && t('record.ask.plaCheck')}</p>
      <div className="tallies">
        {protocol.codes.map((code) => {
          const n = record?.counts[code.id] ?? 0;
          return (
            <div key={code.id} className="tally" role="group" aria-label={code.name}>
              <span className="tally-name">
                <CodeTile code={code} />
                {code.name}
              </span>
              <button
                type="button"
                aria-label={t('common.less', { label: code.name })}
                disabled={blocked || n === 0}
                onClick={() => {
                  add(code, -1);
                }}
              >
                <Icon name="remove" />
              </button>
              <output className="tally-value">
                {n}
                <small>{t('record.count.of', { total: present })}</small>
              </output>
              <button
                type="button"
                aria-label={t('common.plus', { label: code.name })}
                disabled={blocked || n >= present}
                onClick={() => {
                  add(code, 1);
                }}
              >
                <Icon name="add" />
              </button>
            </div>
          );
        })}
      </div>
      <div className="pad-extra">
        <NoneButton
          disabled={blocked}
          pressed={
            record !== undefined &&
            !record.discarded &&
            Object.values(record.counts).every((n) => n === 0)
          }
          label={t('record.nobody')}
          onClick={() => {
            edit(() => ({ counts: {}, discarded: false }), t('record.nobody'));
          }}
        />
        <DiscardButton
          disabled={blocked}
          pressed={record?.discarded ?? false}
          onClick={() => {
            edit((r) => ({ counts: {}, discarded: !r.discarded }), t('record.discard'));
          }}
        />
      </div>
    </>
  );
}

/** Valoració d'1 a 5 de cada conducta, per franges. */
export function RatingPad({ pad }: { pad: Pad }) {
  const { recorder, state, subjectId, paused } = pad;
  const { protocol } = state.session;
  const { anchors, slots } =
    protocol.method.id === 'rating' ? protocol.method.params : { anchors: [], slots: [] };
  const [slot, setSlot] = useState(0);
  const record = findInterval(state.intervals, subjectId, slot);
  return (
    <>
      {slots.length > 1 && (
        <Segmented
          label={t('record.slot')}
          value={slot}
          options={slots.map((label, i) => ({ value: i, label }))}
          onChange={setSlot}
        />
      )}
      <div className="ratings">
        {protocol.codes.map((code) => (
          <fieldset key={code.id} className="rating" disabled={paused}>
            <legend>
              <CodeTile code={code} />
              {code.name}
            </legend>
            {code.definition && <p className="hint">{code.definition}</p>}
            <div className="rating-scale">
              {anchors.map((anchor, i) => (
                <button
                  key={anchor}
                  type="button"
                  aria-pressed={record?.counts[code.id] === i + 1}
                  onClick={() => {
                    const change = editInterval(
                      recorder.state.getState(),
                      subjectId,
                      slot,
                      (r) => ({ counts: { ...r.counts, [code.id]: i + 1 } }),
                    );
                    recorder.commit([change], code.name);
                  }}
                >
                  <strong>{i + 1}</strong>
                  {anchor}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </>
  );
}

export function MethodPad({ pad }: { pad: Pad }) {
  const { method } = pad.state.session.protocol;
  const timing = intervalTiming(method);
  if (method.id === 'rating') return <RatingPad pad={pad} />;
  if (method.id === 'abcNarrative') return <NarrativePad pad={pad} />;
  if (!timing) return <ContinuousPad pad={pad} episodes={method.id === 'abc'} />;
  if (method.id === 'scan') return <ScanPad pad={pad} timing={timing} />;
  if (method.id === 'plaCheck') return <CountPad pad={pad} timing={timing} />;
  return <IntervalPad pad={pad} timing={timing} />;
}

/** Obre els detalls de l'últim registre; la marca del codi diu de quina conducta són. */
export function LastEventButton({ pad, openId }: { pad: Pad; openId: Id | null }) {
  const { events, session } = pad.state;
  const last = events.at(-1);
  const target = events.find((e) => e.id === openId) ?? last;
  const code = session.protocol.codes.find((c) => c.id === target?.codeId);
  return (
    <Button
      {...(code ? { lead: <CodeTile code={code} /> } : { icon: 'edit_note' })}
      disabled={!last}
      aria-pressed={openId !== null}
      onClick={() => {
        if (openId !== null) pad.openPanel(null);
        else if (last) pad.openPanel({ kind: 'event', id: last.id });
      }}
    >
      {t('record.details')}
      {code && <small>{code.name}</small>}
    </Button>
  );
}
