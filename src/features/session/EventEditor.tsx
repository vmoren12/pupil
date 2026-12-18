import { useState } from 'react';
import { formatClock, isOpen, parseClock, type SessionBundle } from '../../domain/session';
import type { BehaviorEvent, Subject } from '../../domain/types';
import { t } from '../../i18n';
import { BufferedText } from '../../ui/BufferedText';
import { Button, IconButton } from '../../ui/controls';
import { Select } from '../../ui/Select';
import { EventFields } from '../record/EventFields';

const ALL = '';

function TimeField({
  label,
  value,
  min,
  max,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (ms: number) => void;
}) {
  const [bad, setBad] = useState(false);
  return (
    <BufferedText
      label={label}
      value={formatClock(value)}
      error={
        bad ? t('event.time.invalid', { from: formatClock(min), to: formatClock(max) }) : undefined
      }
      onCommit={(text) => {
        const ms = parseClock(text);
        // L'hora s'escriu en segons sencers: el marge és l'arrodoniment del que es veu.
        const ok = ms !== null && ms >= min - 999 && ms <= max + 999;
        setBad(!ok);
        if (ok && text !== formatClock(value)) onCommit(Math.min(max, Math.max(min, ms)));
      }}
    />
  );
}

/** Correcció d'un esdeveniment després de la sessió. */
export function EventEditor({
  bundle,
  event,
  subjects,
  onChange,
  onRemove,
  onClose,
}: {
  bundle: SessionBundle;
  event: BehaviorEvent;
  subjects: Subject[];
  onChange: (patch: (current: BehaviorEvent) => Partial<BehaviorEvent>) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const { session } = bundle;
  const { protocol, effectiveMs } = session;
  const code = protocol.codes.find((c) => c.id === event.codeId);
  const isState = code?.kind === 'state';
  return (
    <div className="editor" role="group" aria-label={t('event.edit')}>
      <div className="panel-head">
        <h2>{t('event.edit')}</h2>
        <Button variant="quiet" icon="delete" onClick={onRemove}>
          {t('event.delete')}
        </Button>
        <IconButton icon="close" label={t('common.close')} onClick={onClose} />
      </div>
      <div className="row">
        {protocol.codes.length > 0 && protocol.method.id !== 'abcNarrative' && (
          <Select
            label={t('event.code')}
            value={event.codeId}
            options={protocol.codes.map((c) => ({ value: c.id, label: c.name, color: c.color }))}
            onChange={(codeId) => {
              const kind = protocol.codes.find((c) => c.id === codeId)?.kind;
              onChange((e) => ({
                codeId,
                endMs: kind === 'state' ? (e.endMs ?? e.startMs) : null,
              }));
            }}
          />
        )}
        {subjects.length > 1 && (
          <Select
            label={t('record.subject')}
            value={event.subjectId ?? ALL}
            options={subjects.map((s) => ({ value: s.id, label: s.code }))}
            onChange={(id) => {
              onChange(() => ({ subjectId: id || null }));
            }}
          />
        )}
        <TimeField
          key={`start-${String(event.startMs)}`}
          label={t('event.start')}
          value={event.startMs}
          min={0}
          max={isState ? (event.endMs ?? effectiveMs) : effectiveMs}
          onCommit={(startMs) => {
            onChange(() => ({ startMs }));
          }}
        />
        {isState && !isOpen(event, protocol) && (
          <TimeField
            key={`end-${String(event.endMs)}`}
            label={t('event.end')}
            value={event.endMs ?? event.startMs}
            min={event.startMs}
            max={effectiveMs}
            onCommit={(endMs) => {
              onChange(() => ({ endMs }));
            }}
          />
        )}
      </div>
      <EventFields protocol={protocol} event={event} onChange={onChange} />
    </div>
  );
}
