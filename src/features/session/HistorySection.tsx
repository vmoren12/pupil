import { useHistory } from '../../data/context';
import { formatClock, type Change } from '../../domain/session';
import type { Id, Protocol } from '../../domain/types';
import { formatMoment, t } from '../../i18n';
import { Section } from '../../ui/layout';

function describe(change: Change, protocol: Protocol): string {
  const action = !change.before ? 'added' : !change.after ? 'removed' : 'changed';
  if (change.kind === 'event') {
    const row = change.after ?? change.before;
    const code = protocol.codes.find((c) => c.id === row?.codeId);
    return t(`history.event.${action}`, {
      name: code?.name ?? t('record.episode'),
      time: formatClock(row?.startMs ?? 0),
    });
  }
  if (change.kind === 'interval')
    return t('history.interval', { n: ((change.after ?? change.before)?.index ?? 0) + 1 });
  return t(`history.comment.${action}`);
}

/** Correccions fetes després de tancar la sessió, de la més recent a la més antiga. */
export function HistorySection({ sessionId, protocol }: { sessionId: Id; protocol: Protocol }) {
  const entries = useHistory(sessionId);
  if (!entries || entries.length === 0) return null;
  return (
    <Section title={t('history.title')} icon="history">
      <ul className="history">
        {entries.map((entry) => (
          <li key={entry.id}>
            <span className="muted">{formatMoment(entry.at)}</span>
            <span>{entry.changes.map((c) => describe(c, protocol)).join(' ')}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
