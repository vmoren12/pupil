import { ca } from './ca';

/** El català és la llengua de referència: qualsevol altra ha de tenir les mateixes claus. */
export type Key = keyof typeof ca;
export type Dictionary = Record<Key, string>;

/** Per afegir una llengua: un fitxer nou que compleixi `Dictionary` i una entrada aquí. */
const LOCALES = { ca: { tag: 'ca-ES', dictionary: ca as Dictionary } };
const locale = LOCALES.ca;

const plural = new Intl.PluralRules(locale.tag);
const dateFormat = new Intl.DateTimeFormat(locale.tag, { dateStyle: 'medium' });
const momentFormat = new Intl.DateTimeFormat(locale.tag, {
  dateStyle: 'medium',
  timeStyle: 'short',
});
const numberFormats = [0, 1, 2, 3].map(
  (maximumFractionDigits) => new Intl.NumberFormat(locale.tag, { maximumFractionDigits }),
);

export function t(key: Key, params: Record<string, string | number> = {}): string {
  return locale.dictionary[key].replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

type PluralBase = { [K in Key]: K extends `${infer B}.one` ? B : never }[Key];

/** Text amb recompte: fa servir les claus `base.one` i `base.other`. */
export function tn(base: PluralBase, n: number): string {
  const form = plural.select(n) === 'one' ? 'one' : 'other';
  return t(`${base}.${form}`, { n: formatNumber(n) });
}

const shortDayFormat = new Intl.DateTimeFormat(locale.tag, { day: 'numeric', month: 'numeric' });

/** «12/1», per als eixos dels gràfics. */
export const formatShortDay = (ms: number) => shortDayFormat.format(ms);
export const formatDate = (ms: number) => dateFormat.format(ms);
export const formatMoment = (ms: number) => momentFormat.format(ms);
export const formatDay = (day: string) => dateFormat.format(new Date(`${day}T12:00:00`));
/** Amb el signe menys tipogràfic, que no es confon amb un guionet. */
export function formatNumber(n: number, digits = 1): string {
  const text = numberFormats[digits]?.format(n) ?? String(n);
  return text === '-0' ? '0' : text.replace('-', '−');
}
