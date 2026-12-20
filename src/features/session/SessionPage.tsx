import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useBundle, useCase, usePhases, useStore, useSubjects } from '../../data/context';
import { etogramRows } from '../../domain/marks';
import {
  createEvent,
  formatClock,
  invert,
  modeOf,
  type Change,
  type SessionBundle,
} from '../../domain/session';
import type { BehaviorEvent, Id, Subject } from '../../domain/types';
import { formatMoment, t } from '../../i18n';
import { showToast, trackSave } from '../../state/ui';
import { BufferedText } from '../../ui/BufferedText';
import { Button, Chips, IconButton, LinkButton } from '../../ui/controls';
import { Etogram } from '../../ui/Etogram';
import { Icon } from '../../ui/Icon';
import { CodeTile, Loading, Meta, NotFound, Page, Section } from '../../ui/layout';
import { Menu } from '../../ui/Menu';
import { METHOD_ICONS } from '../../ui/names';
import { CaseExport } from '../files/CaseExport';
import { continueSession } from '../record/finish';
import { sessionTitle } from '../sessions/title';
import { EventEditor } from './EventEditor';
import { HistorySection } from './HistorySection';
import { IntervalEditor, slotCount } from './IntervalEditor';
import { SummaryTable } from './SummaryTable';

const MAX_ZOOM = 16;

function EventTable({
  bundle,
  subjects,
  events,
  selected,
  onSelect,
}: {
  bundle: SessionBundle;
  subjects: Subject[];
  events: BehaviorEvent[];
  selected: Id | null;
  onSelect: (id: Id) => void;
}) {
  const { protocol } = bundle.session;
  const details = (e: BehaviorEvent) =>
    [
      protocol.antecedents.find((a) => a.id === e.antecedentId)?.label,
      protocol.consequences.find((c) => c.id === e.consequenceId)?.label,
      ...protocol.modifiers.flatMap((m) => {
        const value = e.modifiers[m.id];
        return value ? [`${m.name}: ${value}`] : [];
      }),
      e.comment,
    ]
      .filter(Boolean)
      .join('; ');
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">{t('event.start')}</th>
            <th scope="col">{t('event.code')}</th>
            <th scope="col" className="number-cell">
              {t('event.duration')}
            </th>
            {subjects.length > 1 && <th scope="col">{t('record.subject')}</th>}
            <th scope="col">{t('event.details')}</th>
            <th scope="col">
              <span className="visually-hidden">{t('event.edit')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {events.map((e) => {
            const code = protocol.codes.find((c) => c.id === e.codeId);
            return (
              <tr key={e.id} data-selected={e.id === selected}>
                <td>{formatClock(e.startMs)}</td>
                <td>
                  <span className="code-cell">
                    {code && <CodeTile code={code} />}
                    {code?.name ?? t('record.episode')}
                  </span>
                </td>
                <td className="number-cell">
                  {e.endMs === null ? (
                    <span className="muted">–</span>
                  ) : (
                    formatClock(e.endMs - e.startMs)
                  )}
                </td>
                {subjects.length > 1 && <td>{subjects.find((s) => s.id === e.subjectId)?.code}</td>}
                <td className="details-cell">{details(e)}</td>
                <td>
                  <IconButton
                    icon="edit"
                    label={t('event.editAt', { time: formatClock(e.startMs) })}
                    onClick={() => {
                      onSelect(e.id);
                    }}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SessionView({ bundle, subjects }: { bundle: SessionBundle; subjects: Subject[] }) {
  const store = useStore();
  const navigate = useNavigate();
  const { session, events, comments } = bundle;
  const { protocol } = session;
  const owner = useCase(session.caseId);
  const phase = usePhases(session.caseId)?.find((p) => p.id === session.phaseId);
  const mode = modeOf(protocol.method.id);
  const byEvents = mode === 'continuous' || mode === 'episodes';
  const [selected, setSelected] = useState<Id | null>(null);
  const [only, setOnly] = useState<Id | null>(null);
  const [zoom, setZoom] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [position, setPosition] = useState<{ index: number; subjectId: Id | null }>({
    index: 0,
    subjectId: null,
  });
  const reviewed = session.status === 'reviewed';
  const ownerName = owner?.name ?? t('case.untitled');

  const correct = async (changes: Change[], done?: string) => {
    const write = (list: Change[]) =>
      trackSave(`${session.id}-correccio`, () => store.sessions.apply(session.id, list, true));
    if ((await write(changes)) && done)
      showToast(done, {
        label: t('common.undo'),
        run: () => void write(invert(changes)),
      });
  };
  const patchEvent = (
    id: Id,
    patch: (current: BehaviorEvent) => Partial<BehaviorEvent>,
    done?: string,
  ) => {
    const before = events.find((e) => e.id === id);
    if (!before) return;
    void correct([{ kind: 'event', before, after: { ...before, ...patch(before) } }], done);
  };
  const remove = async () => {
    if (!(await trackSave(`${session.id}-trash`, () => store.sessions.trash(session.id)))) return;
    showToast(t('session.deleted'), {
      label: t('common.undo'),
      run: () => void trackSave(`${session.id}-trash`, () => store.sessions.restore(session.id)),
    });
    void navigate(`/casos/${session.caseId}`, { replace: true });
  };
  const addEvent = () => {
    const code = protocol.codes[0];
    const startMs = Math.min(session.effectiveMs, events.at(-1)?.startMs ?? 0);
    const created = createEvent(session, {
      startMs,
      codeId: protocol.method.id === 'abcNarrative' ? null : (code?.id ?? null),
      endMs: code?.kind === 'state' && protocol.method.id !== 'abcNarrative' ? startMs : null,
      subjectId: only ?? subjects[0]?.id ?? null,
    });
    setSelected(created.id);
    void correct([{ kind: 'event', before: null, after: created }]);
  };

  const rows = etogramRows(bundle, subjects, session.effectiveMs, only);
  const shown = events.filter((e) => only === null || e.subjectId === only);
  const event = events.find((e) => e.id === selected);

  return (
    <Page
      title={sessionTitle(session)}
      rename={{
        label: t('session.rename'),
        value: session.name ?? '',
        placeholder: formatMoment(session.startedAt),
        onSave: (name) =>
          void trackSave(`${session.id}-session`, () => store.sessions.save({ ...session, name })),
      }}
      back={{ to: `/casos/${session.caseId}`, page: ownerName }}
      meta={
        <>
          {session.name?.trim() && (
            <Meta icon="calendar_month">{formatMoment(session.startedAt)}</Meta>
          )}
          <Meta icon={METHOD_ICONS[protocol.method.id]}>{protocol.name}</Meta>
          <Meta icon="timer">{formatClock(session.effectiveMs)}</Meta>
          {phase && <Meta icon="flag">{`${phase.label} ${phase.name}`.trim()}</Meta>}
          {session.observer && <Meta icon="visibility">{session.observer}</Meta>}
          {session.origin === 'retrospective' && (
            <Meta icon="history">{t('session.retrospective')}</Meta>
          )}
          {reviewed && <Meta icon="check_circle">{t('session.status.reviewed')}</Meta>}
        </>
      }
      actions={
        <>
          <LinkButton
            to={`/observar?cas=${session.caseId}&protocol=${protocol.id}`}
            icon="play_arrow"
          >
            {t('session.repeat')}
          </LinkButton>
          <Menu
            items={[
              {
                icon: 'play_circle',
                label: t('session.continue'),
                run: () =>
                  void continueSession(store, session.id).then((ok) => {
                    if (ok) void navigate(`/registre/${session.id}`);
                  }),
              },
              {
                icon: 'check_circle',
                label: t(reviewed ? 'session.unreview' : 'session.review'),
                run: () =>
                  void trackSave(`${session.id}-session`, () =>
                    store.sessions.save({ ...session, status: reviewed ? 'closed' : 'reviewed' }),
                  ),
              },
              {
                icon: 'download',
                label: t('session.export'),
                run: () => {
                  setExporting(true);
                },
              },
              {
                icon: 'delete',
                danger: true,
                label: t('session.delete'),
                run: () => void remove(),
              },
            ]}
          />
        </>
      }
    >
      {subjects.length > 1 && mode !== 'count' && (
        <div className="filter">
          <Chips
            single
            label={t('session.filter')}
            value={only ? [only] : []}
            options={subjects.map((s) => ({ value: s.id, label: s.code }))}
            onChange={([id = null]) => {
              setOnly(id);
            }}
          />
        </div>
      )}

      {mode !== 'rating' && rows.length > 0 && (
        <Section
          title={t('session.etogram')}
          icon="view_timeline"
          actions={
            <>
              <IconButton
                icon="remove"
                label={t('session.zoomOut')}
                disabled={zoom === 1}
                onClick={() => {
                  setZoom(zoom / 2);
                }}
              />
              <IconButton
                icon="add"
                label={t('session.zoomIn')}
                disabled={zoom === MAX_ZOOM}
                onClick={() => {
                  setZoom(zoom * 2);
                }}
              />
            </>
          }
        >
          <div className="etogram-scroll">
            <div style={{ width: `${String(zoom * 100)}%` }}>
              <Etogram
                label={t('session.etogram')}
                rows={rows}
                from={0}
                to={Math.max(session.effectiveMs, 1000)}
                selectedId={selected}
                onSelect={(id) => {
                  if (byEvents) setSelected(id);
                  const record = bundle.intervals.find((r) => r.id === id);
                  if (record) setPosition({ index: record.index, subjectId: record.subjectId });
                }}
                {...(byEvents
                  ? {
                      onMove: (id: Id, startMs: number, endMs: number | null) => {
                        patchEvent(id, () => ({ startMs, endMs }), t('event.moved'));
                      },
                    }
                  : {})}
              />
            </div>
          </div>
          {byEvents && events.length > 0 && <p className="hint">{t('session.etogram.hint')}</p>}
        </Section>
      )}

      {event && (
        <EventEditor
          key={event.id}
          bundle={bundle}
          event={event}
          subjects={subjects}
          onChange={(patch) => {
            patchEvent(event.id, patch);
          }}
          onRemove={() => {
            void correct([{ kind: 'event', before: event, after: null }], t('event.deleted'));
          }}
          onClose={() => {
            setSelected(null);
          }}
        />
      )}

      {protocol.codes.length > 0 && (
        <Section title={t('summary.title')} icon="monitoring" flush>
          <SummaryTable bundle={bundle} subjects={subjects} subjectId={only} />
        </Section>
      )}

      {byEvents ? (
        <Section
          title={t('session.events')}
          icon="timeline"
          flush={shown.length > 0}
          actions={
            <Button icon="add" onClick={addEvent}>
              {t('event.add')}
            </Button>
          }
        >
          {shown.length > 0 ? (
            <EventTable
              bundle={bundle}
              subjects={subjects}
              events={shown}
              selected={selected}
              onSelect={(id) => {
                setSelected(id);
                requestAnimationFrame(() => {
                  document.querySelector('.editor')?.scrollIntoView({ block: 'center' });
                });
              }}
            />
          ) : (
            <p className="muted">{t('session.events.empty')}</p>
          )}
        </Section>
      ) : (
        <Section title={t('interval.edit')} icon="edit">
          {slotCount(bundle) > 0 ? (
            <IntervalEditor
              bundle={bundle}
              subjects={subjects}
              position={position}
              onMove={setPosition}
              onChange={(change) => void correct([change])}
            />
          ) : (
            <p className="muted">{t('interval.empty')}</p>
          )}
        </Section>
      )}

      <Section title={t('session.notes')} icon="chat">
        <div className="form">
          {comments.length > 0 && (
            <ul className="comments">
              {comments.map((c) => (
                <li key={c.id}>
                  <BufferedText
                    label={t('record.comment.at', { time: formatClock(c.atMs) })}
                    value={c.text}
                    onCommit={(text) => {
                      void correct([{ kind: 'comment', before: c, after: { ...c, text } }]);
                    }}
                  />
                  <IconButton
                    icon="delete"
                    label={t('comment.delete', { time: formatClock(c.atMs) })}
                    onClick={() => {
                      void correct(
                        [{ kind: 'comment', before: c, after: null }],
                        t('comment.deleted'),
                      );
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
          <BufferedText
            multiline
            label={t('session.notes.label')}
            value={session.notes}
            onCommit={(notes) =>
              void trackSave(`${session.id}-session`, () =>
                store.sessions.save({ ...session, notes }),
              )
            }
          />
        </div>
      </Section>
      <HistorySection sessionId={session.id} protocol={protocol} />
      {owner === null && (
        <p className="note">
          <Icon name="warning" />
          <span>
            {t('session.caseTrashed')} <Link to="/configuracio/paperera">{t('trash.title')}</Link>
          </span>
        </p>
      )}
      {exporting && (
        <CaseExport
          caseId={session.caseId}
          initial={[session.id]}
          onClose={() => {
            setExporting(false);
          }}
        />
      )}
    </Page>
  );
}

export function SessionPage() {
  const { id = '' } = useParams();
  const bundle = useBundle(id);
  const all = useSubjects(bundle?.session.caseId ?? '');
  if (bundle === undefined || !all) return <Loading />;
  if (bundle === null) return <NotFound />;
  if (bundle.session.status === 'running') return <Navigate to={`/registre/${id}`} replace />;
  const subjects = bundle.session.subjectIds.flatMap((s) => all.find((x) => x.id === s) ?? []);
  return <SessionView key={id} bundle={bundle} subjects={subjects} />;
}
