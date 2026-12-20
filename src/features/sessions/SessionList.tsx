import { Link } from 'react-router-dom';
import { etogramRows } from '../../domain/marks';
import { formatClock, type SessionBundle } from '../../domain/session';
import type { Case, Subject } from '../../domain/types';
import { formatMoment, t } from '../../i18n';
import { Etogram } from '../../ui/Etogram';
import { Icon } from '../../ui/Icon';
import { METHOD_ICONS } from '../../ui/names';
import { sessionTitle } from './title';

/** Sessions amb l'etograma en petit: de cop d'ull ja es veu com ha anat cadascuna. */
export function SessionList({
  bundles,
  cases,
  subjects,
}: {
  bundles: SessionBundle[];
  /** Amb els casos, cada fila diu de quin és. */
  cases?: Case[];
  subjects: Subject[];
}) {
  return (
    <ul className="list">
      {bundles.map((bundle) => {
        const { session } = bundle;
        const running = session.status === 'running';
        const owner = cases?.find((c) => c.id === session.caseId);
        const observed = subjects.filter((s) => session.subjectIds.includes(s.id));
        const rows = etogramRows(bundle, observed, session.effectiveMs)
          .filter((r) => r.marks.length > 0)
          .slice(0, 8);
        const date = formatMoment(session.startedAt);
        const name = session.name?.trim();
        return (
          <li key={session.id}>
            <Link
              className="list-row session-row"
              to={running ? `/registre/${session.id}` : `/sessions/${session.id}`}
            >
              <Icon name={METHOD_ICONS[session.protocol.method.id]} />
              <span className="list-text">
                <span className="list-title">
                  {owner ? owner.name || t('case.untitled') : sessionTitle(session)}
                </span>
                <span className="list-meta">
                  {owner && name && <span>{name}</span>}
                  {(owner || name) && <span>{date}</span>}
                  <span>{session.protocol.name || t('protocol.untitled')}</span>
                </span>
              </span>
              {running ? (
                <span className="tag tag-live">{t('session.status.running')}</span>
              ) : (
                <>
                  <Etogram
                    mini
                    label={t('session.etogram')}
                    rows={rows}
                    from={0}
                    to={Math.max(session.effectiveMs, 1)}
                  />
                  <span className="list-time">{formatClock(session.effectiveMs)}</span>
                </>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
