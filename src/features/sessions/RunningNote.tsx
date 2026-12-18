import { Link } from 'react-router-dom';
import type { Session } from '../../domain/types';
import { t } from '../../i18n';
import { Icon } from '../../ui/Icon';

/** Avisa que hi ha una sessió sense acabar i porta a continuar-la. */
export function RunningNote({ session }: { session: Session }) {
  return (
    <p className="note">
      <Icon name="timer" />
      <span>
        {t('prepare.running')}{' '}
        <Link to={`/registre/${session.id}`}>{t('prepare.running.open')}</Link>
      </span>
    </p>
  );
}
