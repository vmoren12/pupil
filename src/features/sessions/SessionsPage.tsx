import { useState } from 'react';
import { useAllSubjects, useCases, useRecentBundles } from '../../data/context';
import { matches } from '../../domain/search';
import { t } from '../../i18n';
import { Button, LinkButton, SearchField } from '../../ui/controls';
import { EmptyState, Loading, Page, Section } from '../../ui/layout';
import { SessionList } from './SessionList';

const PAGE = 30;

export function SessionsPage() {
  const [limit, setLimit] = useState(PAGE);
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
    ),
  );
  return (
    <Page
      title={t('sessions.title')}
      actions={
        <LinkButton to="/sessions/importar" icon="upload">
          {t('io.import')}
        </LinkButton>
      }
    >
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
