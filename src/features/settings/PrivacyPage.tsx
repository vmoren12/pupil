import { t } from '../../i18n';
import { Page, Section } from '../../ui/layout';

const TOPICS = [
  ['where', 'home'],
  ['who', 'visibility'],
  ['lock', 'lock'],
  ['names', 'label'],
  ['backup', 'download'],
  ['delete', 'delete'],
] as const;

export function PrivacyPage() {
  return (
    <Page title={t('privacy.title')} back={{ to: '/configuracio', page: t('settings.title') }}>
      {TOPICS.map(([topic, icon]) => (
        <Section key={topic} icon={icon} title={t(`privacy.${topic}`)}>
          <p>{t(`privacy.${topic}.text`)}</p>
        </Section>
      ))}
    </Page>
  );
}
