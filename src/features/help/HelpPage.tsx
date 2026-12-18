import { useRef } from 'react';
import { Link } from 'react-router-dom';
import guide from '../../../docs/GUIA.md?raw';
import method from '../../../docs/METODOLOGIA.md?raw';
import { t } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { Page } from '../../ui/layout';
import { parseMarkdown, parseSpans, type Block } from './markdown';

const DOCS = { guide: parseMarkdown(guide), method: parseMarkdown(method) };

function Inline({ text }: { text: string }) {
  return parseSpans(text).map((s, i) =>
    s.style === 'strong' ? (
      <strong key={i}>{s.text}</strong>
    ) : s.style === 'em' ? (
      <em key={i}>{s.text}</em>
    ) : (
      s.text
    ),
  );
}

function BlockView({ block }: { block: Block }) {
  if (block.kind === 'heading') {
    const Tag = block.level === 2 ? 'h2' : 'h3';
    return <Tag tabIndex={-1}>{block.text}</Tag>;
  }
  if (block.kind === 'text')
    return (
      <p>
        <Inline text={block.text} />
      </p>
    );
  if (block.kind === 'list') {
    const Tag = block.ordered ? 'ol' : 'ul';
    return (
      <Tag>
        {block.items.map((item) => (
          <li key={item}>
            <Inline text={item} />
          </li>
        ))}
      </Tag>
    );
  }
  return (
    <table>
      <thead>
        <tr>
          {block.header.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {block.rows.map((row) => (
          <tr key={row[0]}>
            {row.map((cell, i) => (
              <td key={i}>
                <Inline text={cell} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Ensenya un document de docs/, perquè l'ajuda de l'app i la del projecte siguin la mateixa. */
export function HelpPage({ doc }: { doc: keyof typeof DOCS }) {
  const article = useRef<HTMLElement>(null);
  const { title, blocks } = DOCS[doc];
  const other = doc === 'guide' ? 'method' : 'guide';
  const go = (text: string) => {
    const headings = article.current?.querySelectorAll('h2') ?? [];
    const heading = [...headings].find((h) => h.textContent === text);
    heading?.scrollIntoView({ block: 'start' });
    heading?.focus({ preventScroll: true });
  };
  return (
    <Page
      title={title}
      back={{ to: '/configuracio', page: t('settings.title') }}
      actions={
        <Link className="button" to={other === 'guide' ? '/ajuda' : '/ajuda/metode'}>
          <Icon name={other === 'guide' ? 'menu_book' : 'rule'} />
          <span>{t(`help.${other}`)}</span>
        </Link>
      }
    >
      <div className="manual">
        <nav aria-label={t('help.contents')}>
          <ul>
            {blocks.map(
              (b) =>
                b.kind === 'heading' &&
                b.level === 2 && (
                  <li key={b.text}>
                    <button
                      type="button"
                      onClick={() => {
                        go(b.text);
                      }}
                    >
                      {b.text}
                    </button>
                  </li>
                ),
            )}
          </ul>
        </nav>
        <article ref={article}>
          {blocks.map((b, i) => (
            <BlockView key={i} block={b} />
          ))}
        </article>
      </div>
    </Page>
  );
}
