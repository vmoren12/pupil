import { useNavigate } from 'react-router-dom';
import { useStore } from '../../data/context';
import { duplicateProtocol } from '../../domain/protocol';
import type { Protocol } from '../../domain/types';
import { t } from '../../i18n';
import { showToast, trackSave } from '../../state/ui';
import { Button, LinkButton } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { CodeTile, Meta, Page, Section } from '../../ui/layout';
import { KIND_ICONS, METHOD_ICONS, VALENCE_ICONS } from '../../ui/names';
import { MethodHelp } from './MethodSelect';

const PARTS = ['inclusion', 'exclusion', 'example', 'counterexample'] as const;

/** Una plantilla es pot llegir, provar i fer servir; per canviar-la, se'n fa una còpia. */
export function TemplateView({ protocol }: { protocol: Protocol }) {
  const store = useStore();
  const navigate = useNavigate();
  const adapt = async () => {
    const copy = duplicateProtocol(protocol, protocol.name);
    if (!(await trackSave(copy.id, () => store.protocols.save(copy)))) return;
    showToast(t('template.adapted'));
    void navigate(`/protocols/${copy.id}`);
  };
  return (
    <Page
      title={protocol.name}
      back={{ to: '/protocols', page: t('protocols.title') }}
      meta={
        <>
          <Meta icon="library_books">{t('template.tag')}</Meta>
          <Meta icon={METHOD_ICONS[protocol.method.id]}>{t(`method.${protocol.method.id}`)}</Meta>
        </>
      }
      actions={
        <>
          <LinkButton to={`/provar/${protocol.id}`} icon="visibility">
            {t('protocol.try')}
          </LinkButton>
          <Button icon="content_copy" onClick={() => void adapt()}>
            {t('template.adapt')}
          </Button>
          <LinkButton to={`/observar?protocol=${protocol.id}`} variant="primary" icon="play_arrow">
            {t('protocol.observe')}
          </LinkButton>
        </>
      }
    >
      <div className="lead">
        <p>{protocol.description}</p>
        <MethodHelp method={protocol.method.id} />
      </div>
      <p className="note">
        <Icon name="rule" />
        <span>{t('template.review')}</span>
      </p>
      <Section title={t('protocol.section.codes')} icon="checklist" flush>
        <ul className="definitions">
          {protocol.codes.map((c) => (
            <li key={c.id}>
              <CodeTile code={c} />
              <div>
                <h3>{c.name}</h3>
                <p>{c.definition}</p>
                <details>
                  <summary>
                    <Icon name="expand_more" />
                    {t('template.more')}
                  </summary>
                  <dl>
                    {PARTS.filter((part) => c[part]).map((part) => (
                      <div key={part}>
                        <dt>{t(`code.${part}`)}</dt>
                        <dd>{c[part]}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              </div>
              <span className="code-meta">
                <Icon name={KIND_ICONS[c.kind]} />
                {t(`code.kind.${c.kind}`)}
                <Icon name={VALENCE_ICONS[c.valence]} />
                {t(`code.valence.${c.valence}`)}
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </Page>
  );
}
