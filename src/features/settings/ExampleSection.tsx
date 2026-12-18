import { useCases, useStore } from '../../data/context';
import { isExample } from '../../domain/example';
import { t } from '../../i18n';
import { Button } from '../../ui/controls';
import { Section } from '../../ui/layout';
import { loadExample, removeExample } from './example';

export function ExampleSection() {
  const store = useStore();
  const cases = useCases();
  const loaded = cases?.some((c) => isExample(c.id));
  return (
    <Section title={t('example.title')} icon="library_books">
      <p className="muted">{t('example.text')}</p>
      <div className="actions">
        {loaded ? (
          <Button icon="delete" onClick={() => void removeExample(store)}>
            {t('example.remove')}
          </Button>
        ) : (
          <Button icon="add" disabled={!cases} onClick={() => void loadExample(store)}>
            {t('example.load')}
          </Button>
        )}
      </div>
    </Section>
  );
}
