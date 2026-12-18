import {
  completedIntervals,
  comparisonSubject,
  editInterval,
  findInterval,
  formatClock,
  intervalTiming,
  modeOf,
  type Change,
  type SessionBundle,
} from '../../domain/session';
import type { Id, IntervalRecord, Subject } from '../../domain/types';
import { t } from '../../i18n';
import { Chips, NumberField, Segmented, Switch } from '../../ui/controls';
import { Select } from '../../ui/Select';

/** Quants intervals o franges es poden corregir en una sessió. */
export function slotCount({ session }: SessionBundle): number {
  const { method } = session.protocol;
  if (method.id === 'rating') return method.params.slots.length;
  const timing = intervalTiming(method);
  return timing ? completedIntervals(timing, session.effectiveMs) : 0;
}

/** Correcció d'un interval: què s'hi ha marcat, o descartar-lo. */
export function IntervalEditor({
  bundle,
  subjects,
  position,
  onMove,
  onChange,
}: {
  bundle: SessionBundle;
  subjects: Subject[];
  position: { index: number; subjectId: Id | null };
  onMove: (position: { index: number; subjectId: Id | null }) => void;
  onChange: (change: Change) => void;
}) {
  const { protocol } = bundle.session;
  const { method, codes } = protocol;
  const mode = modeOf(method.id);
  const timing = intervalTiming(method);
  const total = slotCount(bundle);
  const index = Math.min(position.index, total - 1);
  const scheduled = comparisonSubject(method, subjects, index);
  const subjectId =
    mode === 'count' ? null : (scheduled?.id ?? position.subjectId ?? subjects[0]?.id ?? null);
  const record = findInterval(bundle.intervals, subjectId, index);
  const edit = (patch: (r: IntervalRecord) => Partial<IntervalRecord>) => {
    onChange(editInterval(bundle, subjectId, index, patch));
  };
  const present = method.id === 'plaCheck' ? method.params.studentsPresent : 0;

  return (
    <div className="editor" role="group" aria-label={t('interval.edit')}>
      <div className="row">
        {method.id === 'rating' ? (
          method.params.slots.length > 1 && (
            <Segmented
              label={t('record.slot')}
              value={index}
              options={method.params.slots.map((label, i) => ({ value: i, label }))}
              onChange={(i) => {
                onMove({ index: i, subjectId });
              }}
            />
          )
        ) : (
          <NumberField
            label={t('interval.number')}
            min={1}
            max={total}
            value={index + 1}
            {...(timing ? { unit: formatClock(index * timing.cycleMs) } : {})}
            onChange={(n) => {
              onMove({ index: n - 1, subjectId });
            }}
          />
        )}
        {scheduled ? (
          <p className="tag">{scheduled.code}</p>
        ) : (
          mode !== 'count' &&
          subjects.length > 1 && (
            <Select
              label={t('record.subject')}
              value={subjectId ?? ''}
              options={subjects.map((s) => ({ value: s.id, label: s.code }))}
              onChange={(id) => {
                onMove({ index, subjectId: id });
              }}
            />
          )
        )}
        {mode !== 'rating' && (
          <Switch
            icon="block"
            label={t('record.discard')}
            checked={record?.discarded ?? true}
            onChange={(discarded) => {
              edit(() => ({ discarded }));
            }}
          />
        )}
      </div>
      {(mode === 'interval' || mode === 'scan') && (
        <Chips
          single={mode === 'scan'}
          label={t('interval.codes')}
          value={record?.codeIds ?? []}
          options={codes.map((c) => ({ value: c.id, label: c.name, color: c.color }))}
          onChange={(codeIds) => {
            edit(() => ({ codeIds, discarded: false }));
          }}
        />
      )}
      {mode === 'count' && (
        <div className="row">
          {codes.map((c) => (
            <NumberField
              key={c.id}
              label={c.name}
              min={0}
              max={present}
              value={record?.counts[c.id] ?? 0}
              onChange={(n) => {
                edit((r) => ({ counts: { ...r.counts, [c.id]: n }, discarded: false }));
              }}
            />
          ))}
        </div>
      )}
      {method.id === 'rating' &&
        codes.map((c) => (
          <Segmented
            key={c.id}
            label={c.name}
            value={record?.counts[c.id] ?? null}
            options={method.params.anchors.map((a, i) => ({
              value: i + 1,
              label: `${String(i + 1)} ${a}`,
            }))}
            onChange={(n) => {
              edit((r) => ({ counts: { ...r.counts, [c.id]: n } }));
            }}
          />
        ))}
    </div>
  );
}
