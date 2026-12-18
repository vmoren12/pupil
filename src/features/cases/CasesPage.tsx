import { useState } from 'react';
import { useCases } from '../../data/context';
import { matches } from '../../domain/search';
import { t, tn } from '../../i18n';
import { LinkButton, SearchField } from '../../ui/controls';
import { EmptyState, Loading, Page, Section } from '../../ui/layout';
import { RestoreButton } from '../files/RestoreButton';
import { CaseList } from './CaseList';

export function CasesPage() {
  const cases = useCases();
  const [query, setQuery] = useState('');
  if (!cases) return <Loading />;

  const create = (
    <LinkButton to="/casos/nou" variant="primary" icon="add">
      {t('cases.new')}
    </LinkButton>
  );
  const open = <RestoreButton label={t('importCase.open')} />;
  if (cases.length === 0) {
    return (
      <Page title={t('cases.title')} actions={open}>
        <EmptyState
          icon="folder_open"
          title={t('cases.empty')}
          text={t('cases.empty.text')}
          action={create}
        />
      </Page>
    );
  }
  const found = cases.filter((c) => matches(query, c.name, c.objective));
  return (
    <Page
      title={t('cases.title')}
      actions={
        <>
          {open}
          {create}
        </>
      }
    >
      <SearchField label={t('cases.search')} value={query} onChange={setQuery} />
      {found.length > 0 ? (
        <Section title={tn('cases.count', found.length)} flush>
          <CaseList cases={found} />
        </Section>
      ) : (
        <p className="muted" role="status">
          {t('common.noResults', { query })}
        </p>
      )}
    </Page>
  );
}
