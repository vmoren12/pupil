import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useOwnProtocols } from '../../data/context';
import { matches } from '../../domain/search';
import { TEMPLATES } from '../../domain/templates';
import type { Protocol } from '../../domain/types';
import { t } from '../../i18n';
import { LinkButton, SearchField } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { CodeTile, Loading, Page, Section } from '../../ui/layout';
import { METHOD_ICONS } from '../../ui/names';

function ProtocolList({ protocols }: { protocols: Protocol[] }) {
  return (
    <ul className="list">
      {protocols.map((p) => (
        <li key={p.id}>
          <Link className="list-row" to={`/protocols/${p.id}`}>
            <Icon name={METHOD_ICONS[p.method.id]} />
            <span className="list-text">
              <span className="list-title">{p.name || t('protocol.untitled')}</span>
              <span className="list-meta">{t(`method.${p.method.id}`)}</span>
            </span>
            <span className="code-strip">
              {p.codes.map((c) => (
                <CodeTile key={c.id} code={c} />
              ))}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ProtocolsPage() {
  const protocols = useOwnProtocols();
  const [query, setQuery] = useState('');
  if (!protocols) return <Loading />;

  const create = (
    <>
      <LinkButton to="/protocols/importar" icon="upload">
        {t('io.import')}
      </LinkButton>
      <LinkButton to="/protocols/nou" variant="primary" icon="add">
        {t('protocols.new')}
      </LinkButton>
    </>
  );
  const search = (list: Protocol[]) =>
    list.filter((p) => matches(query, p.name, p.description, ...p.codes.map((c) => c.name)));
  const own = search(protocols);
  const templates = search(TEMPLATES);
  return (
    <Page title={t('protocols.title')} actions={create}>
      <SearchField label={t('protocols.search')} value={query} onChange={setQuery} />
      {own.length > 0 && (
        <Section title={t('protocols.own')} icon="checklist" flush>
          <ProtocolList protocols={own} />
        </Section>
      )}
      {protocols.length === 0 && !query && <p className="lead">{t('protocols.empty.text')}</p>}
      {templates.length > 0 && (
        <Section title={t('protocols.templates')} icon="library_books" flush>
          <ProtocolList protocols={templates} />
        </Section>
      )}
      {own.length + templates.length === 0 && (
        <p className="muted" role="status">
          {t('common.noResults', { query })}
        </p>
      )}
    </Page>
  );
}
