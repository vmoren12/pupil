import { useEffect, useId, useRef } from 'react';
import { formatClock } from '../../domain/session';
import type { BehaviorEvent, Id, Protocol, Subject } from '../../domain/types';
import { t } from '../../i18n';
import { IconButton } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { CodeTile } from '../../ui/layout';

/** Antecedent, conseqüència, modificadors i comentari, en el mateix ordre que el formulari. */
export function detailsSummary(protocol: Protocol, event: BehaviorEvent): string {
  const label = (list: { id: Id; label: string }[], id: Id | null) =>
    list.find((x) => x.id === id)?.label;
  return [
    label(protocol.antecedents, event.antecedentId),
    label(protocol.consequences, event.consequenceId),
    ...protocol.modifiers.map((m) => event.modifiers[m.id]),
    event.comment,
  ]
    .filter(Boolean)
    .join(', ');
}

/** Per ordre de temps; dos registres al mateix moment, per ordre d'entrada. */
export const byTime = (events: BehaviorEvent[]) =>
  events
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.startMs - b.e.startMs || a.i - b.i)
    .map(({ e }) => e);

/** Anterior i següent, en ordre de temps, amb la posició del triat. */
export function HistoryNav({
  events,
  selectedId,
  onSelect,
}: {
  events: BehaviorEvent[];
  selectedId: Id;
  onSelect: (id: Id) => void;
}) {
  const ordered = byTime(events);
  const at = ordered.findIndex((e) => e.id === selectedId);
  const go = (index: number) => {
    const target = ordered[index];
    if (target) onSelect(target.id);
  };
  return (
    <div className="event-nav">
      <IconButton
        icon="arrow_back"
        label={t('record.history.previous')}
        disabled={at <= 0}
        onClick={() => {
          go(at - 1);
        }}
      />
      <span className="event-nav-count">
        {t('record.history.position', { n: at + 1, total: ordered.length })}
      </span>
      <IconButton
        icon="arrow_forward"
        label={t('record.history.next')}
        disabled={at < 0 || at >= ordered.length - 1}
        onClick={() => {
          go(at + 1);
        }}
      />
    </div>
  );
}

/**
 * Tot el que s'ha registrat fins ara, el més recent al damunt, per triar-ne un i completar-ne els
 * detalls sense aturar l'observació. Plegat, només en queda el títol: les fletxes de dalt ja
 * permeten anar d'un registre a l'altre.
 */
export function EventHistory({
  protocol,
  events,
  subjects,
  selectedId,
  onSelect,
  open,
  onToggle,
}: {
  protocol: Protocol;
  events: BehaviorEvent[];
  subjects: Subject[];
  selectedId: Id;
  onSelect: (id: Id) => void;
  open: boolean;
  onToggle: () => void;
}) {
  const ordered = byTime(events).reverse();
  const listId = useId();
  const list = useRef<HTMLOListElement>(null);
  const title = useId();
  const subjectCode = (id: Id | null) =>
    subjects.length > 1 ? subjects.find((s) => s.id === id)?.code : undefined;

  // La fila triada sempre a la vista. Només es desplaça la llista, no el plafó.
  useEffect(() => {
    const box = list.current;
    const row = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!box || !row) return;
    const top = row.offsetTop - box.offsetTop;
    if (top < box.scrollTop) box.scrollTop = top;
    else if (top + row.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = top + row.offsetHeight - box.clientHeight;
  }, [selectedId, open]);

  return (
    <section className="event-log" aria-labelledby={title}>
      <h2 id={title}>
        <button
          type="button"
          className="event-log-toggle"
          aria-expanded={open}
          aria-controls={listId}
          onClick={onToggle}
        >
          <Icon name="expand_more" />
          {t('record.history')} <span className="muted">{ordered.length}</span>
        </button>
      </h2>
      <ol ref={list} id={listId} className="event-log-list" hidden={!open}>
        {ordered.map((e) => {
          const code = protocol.codes.find((c) => c.id === e.codeId);
          const summary = detailsSummary(protocol, e);
          const who = subjectCode(e.subjectId);
          return (
            <li key={e.id}>
              <button
                type="button"
                className="event-log-item"
                aria-current={e.id === selectedId}
                style={code ? { borderInlineStartColor: code.color } : undefined}
                onClick={() => {
                  onSelect(e.id);
                }}
              >
                <span className="event-log-time">{formatClock(e.startMs)}</span>
                {code ? <CodeTile code={code} /> : <span />}
                <span className="event-log-text">
                  <span>
                    {code?.name ?? t('record.episode')}
                    {who && <span className="event-log-who">{who}</span>}
                  </span>
                  <small data-empty={summary === '' || undefined}>
                    {summary || t('record.episode.pending')}
                  </small>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
