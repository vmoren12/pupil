import { useState } from 'react';
import { useAllSubjects, useCases, useRecentBundles } from '../../data/context';
import { matches } from '../../domain/search';
import { t } from '../../i18n';
import type { Id } from '../../domain/types';
import { Button, LinkButton, SearchField } from '../../ui/controls';
import { ConfirmDialog, EmptyState, Loading, Page, Section } from '../../ui/layout';
import { Select } from '../../ui/Select';
import { CaseExport } from '../files/CaseExport';
import { SessionList } from './SessionList';

const PAGE = 30;

/** Primer es tria el cas; després, al diàleg d'exportar, quines sessions. */
function ExportSessions({
  cases,
  first,
  onClose,
}: {
  cases: { id: Id; name: string }[];
  first: Id;
  onClose: () => void;
}) {
  const [caseId, setCaseId] = useState(first);
  const [ready, setReady] = useState(cases.length === 1);
  if (ready) return <CaseExport caseId={caseId} initial="all" onClose={onClose} />;
  return (
    <ConfirmDialog
      danger={false}
      title={t('export.sessions.title')}
      confirm={t('export.next')}
      cancel={t('common.cancel')}
      onConfirm={() => {
        setReady(true);
      }}
      onClose={onClose}
    >
      <Select
        label={t('export.case')}
        value={caseId}
        onChange={setCaseId}
        options={cases.map((c) => ({ value: c.id, label: c.name || t('case.untitled') }))}
      />
    </ConfirmDialog>
  );
}

export function SessionsPage() {
  const [limit, setLimit] = useState(PAGE);
  const [exporting, setExporting] = useState(false);
  const [query, setQuery] = useState('');
  const bundles = useRecentBundles(limit);
  const cases = useCases();
  const subjects = useAllSubjects();
  if (!bundles || !cases || !subjects) return <Loading />;

  const found = bundles.filter(({ session }) =>
    matches(
      query,
      cases.find((c) => c.id === session.caseId)?.name ?? '',
      session.protocol.name,
      session.observer,
      session.name ?? '',
    ),
  );
  // Casos amb alguna sessió, en l'ordre de la més recent.
  const withSessions = [...new Set(bundles.map((b) => b.session.caseId))]
    .map((id) => cases.find((c) => c.id === id))
    .filter((c) => c !== undefined);
  return (
    <Page
      title={t('sessions.title')}
      actions={
        <>
          {withSessions.length > 0 && (
            <Button
              icon="download"
              onClick={() => {
                setExporting(true);
              }}
            >
              {t('export.title')}
            </Button>
          )}
          <LinkButton to="/sessions/importar" icon="upload">
            {t('io.import')}
          </LinkButton>
        </>
      }
    >
      {exporting && withSessions[0] && (
        <ExportSessions
          cases={withSessions}
          first={withSessions[0].id}
          onClose={() => {
            setExporting(false);
          }}
        />
      )}
      {bundles.length === 0 ? (
        <EmptyState
          icon="timeline"
          title={t('sessions.empty')}
          text={t('sessions.empty.text')}
          action={
            <LinkButton to="/observar" variant="primary" icon="play_arrow">
              {t('prepare.title')}
            </LinkButton>
          }
        />
      ) : (
        <>
          <SearchField label={t('sessions.search')} value={query} onChange={setQuery} />
          {found.length > 0 ? (
            <Section title={t('sessions.recent')} flush>
              <SessionList bundles={found} cases={cases} subjects={subjects} />
            </Section>
          ) : (
            <p className="muted" role="status">
              {t('common.noResults', { query })}
            </p>
          )}
          {bundles.length === limit && (
            <Button
              icon="expand_more"
              onClick={() => {
                setLimit(limit + PAGE);
              }}
            >
              {t('sessions.more')}
            </Button>
          )}
        </>
      )}
    </Page>
  );
}
