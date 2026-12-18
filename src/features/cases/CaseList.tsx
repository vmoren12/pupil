import { Link } from 'react-router-dom';
import { useAllPhases, useAllSessions, useAllSubjects, useProtocols } from '../../data/context';
import { currentPhase, todayLocal } from '../../domain/case';
import type { Case } from '../../domain/types';
import { t, tn } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { UNIT_ICONS } from '../../ui/names';

export function CaseList({ cases }: { cases: Case[] }) {
  const protocols = useProtocols();
  const subjects = useAllSubjects();
  const phases = useAllPhases();
  const sessions = useAllSessions();
  const today = todayLocal();
  return (
    <ul className="list">
      {cases.map((c) => {
        const protocol = protocols?.find((p) => p.id === c.protocolId);
        const own = <T extends { caseId: string }>(rows: T[] | undefined) =>
          rows?.filter((r) => r.caseId === c.id) ?? [];
        const phase = currentPhase(own(phases), today);
        return (
          <li key={c.id}>
            <Link className="list-row" to={`/casos/${c.id}`}>
              <Icon name={UNIT_ICONS[c.unit]} />
              <span className="list-text">
                <span className="list-title">{c.name || t('case.untitled')}</span>
                <span className="list-meta">
                  {protocol
                    ? protocol.name || t('protocol.untitled')
                    : protocols && t('cases.noProtocol')}
                </span>
              </span>
              {phase && <span className="tag">{t('cases.phase', { label: phase.label })}</span>}
              <span className="list-counts">
                <span>{subjects && tn('cases.subjects', own(subjects).length)}</span>
                <span>{sessions && tn('cases.sessions', own(sessions).length)}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
