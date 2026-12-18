import { t, tn } from '../../i18n';
import type { Problem } from '../../io/parseProtocol';
import { Icon } from '../../ui/Icon';
import { Section } from '../../ui/layout';

const SHOWN = 100;

/** El que s'ha corregit o no s'ha entès, amb el lloc exacte del fitxer. */
export function ProblemList({ problems }: { problems: Problem[] }) {
  if (problems.length === 0)
    return (
      <p className="note">
        <Icon name="check_circle" />
        <span>{t('io.problems.none')}</span>
      </p>
    );
  return (
    <Section title={tn('io.problems', problems.length)} icon="warning" flush>
      <ul className="problems">
        {problems.slice(0, SHOWN).map((p, i) => (
          <li key={i}>
            <span className="muted">{p.where}</span>
            <span>{p.text}</span>
          </li>
        ))}
        {problems.length > SHOWN && (
          <li className="muted">{t('io.problems.more', { n: problems.length - SHOWN })}</li>
        )}
      </ul>
    </Section>
  );
}
