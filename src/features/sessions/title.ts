import type { Session } from '../../domain/types';
import { formatMoment } from '../../i18n';

/** Com s'anomena una sessió: el nom que s'hi ha posat o, si no en té, la data i l'hora. */
export const sessionTitle = (session: Session) =>
  session.name?.trim() || formatMoment(session.startedAt);

/** Per a llistes on cal la data encara que hi hagi nom: «Pati (12 de gen. 2027, 10:30)». */
export function sessionLabel(session: Session) {
  const date = formatMoment(session.startedAt);
  const name = session.name?.trim();
  return name ? `${name} (${date})` : date;
}
