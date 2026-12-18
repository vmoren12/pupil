import { newEntity, newId } from './id';
import { defaultKind, defaultMethod, needsCodes } from './methods';
import { nextColor } from './palette';
import { defaultAntecedents, defaultConsequences } from './templates';
import type { BehaviorCode, MethodId, Protocol } from './types';

export const MAX_ABBREVIATION = 4;
/** Per sobre d'aquest nombre de codis la fiabilitat del registre baixa. */
export const RECOMMENDED_CODES = 12;

const STOPWORDS = new Set(
  'a al als amb d de del dels el els en i la les l o per que s se sense un una'.split(' '),
);

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '');

/** «Aixecar-se sense permís» dona AP; una sola paraula en dona les tres primeres lletres. */
export function abbreviate(name: string, taken: string[] = []): string {
  const words = plain(name)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const strong = words.filter((w) => !STOPWORDS.has(w.toLowerCase()));
  const source = strong.length > 0 ? strong : words;
  const base = (
    source.length > 1 ? source.map((w) => w[0]).join('') : (source[0] ?? '').slice(0, 3)
  )
    .slice(0, MAX_ABBREVIATION)
    .toUpperCase();
  if (!base) return '';
  const used = new Set(taken.map((x) => x.toUpperCase()));
  let candidate = base;
  for (let n = 2; used.has(candidate); n++) {
    const suffix = String(n);
    candidate = base.slice(0, MAX_ABBREVIATION - suffix.length) + suffix;
  }
  return candidate;
}

/** Primera lletra lliure del nom; després, qualsevol xifra o lletra lliure. */
export function suggestShortcut(name: string, taken: string[]): string {
  const letters = plain(name)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const pool = letters + '1234567890abcdefghijklmnopqrstuvwxyz';
  return [...pool].find((c) => !taken.includes(c)) ?? '';
}

export function createCode(name: string, existing: BehaviorCode[], method: MethodId): BehaviorCode {
  const taken = (pick: (c: BehaviorCode) => string) => existing.map(pick);
  return {
    id: newId(),
    name: name.trim(),
    abbreviation: abbreviate(
      name,
      taken((c) => c.abbreviation),
    ),
    kind: defaultKind(method),
    groupId: null,
    color: nextColor(taken((c) => c.color)),
    shortcut: suggestShortcut(
      name,
      taken((c) => c.shortcut),
    ),
    definition: '',
    inclusion: '',
    exclusion: '',
    example: '',
    counterexample: '',
    valence: 'problem',
    replacementCodeId: null,
  };
}

export function createProtocol(name: string, method: MethodId): Protocol {
  return {
    ...newEntity(),
    name: name.trim(),
    description: '',
    author: '',
    version: 1,
    origin: 'own',
    method: defaultMethod(method),
    codes: [],
    groups: [],
    modifiers: [],
    variables: [],
    antecedents: defaultAntecedents(newId()),
    consequences: defaultConsequences(newId()),
    alerts: { sound: true, vibration: true },
  };
}

/**
 * Còpia independent, amb identificadors nous també a l'interior, perquè dos protocols no
 * comparteixin mai codis. Es reescriuen totes les referències internes.
 */
export function duplicateProtocol(source: Protocol, name: string): Protocol {
  const ids = new Map<string, string>();
  const fresh = (id: string) => {
    const created = ids.get(id) ?? newId();
    ids.set(id, created);
    return created;
  };
  const ref = (id: string | null) => (id === null ? null : fresh(id));
  const renew = <T extends { id: string }>(items: T[]) =>
    items.map((item) => ({ ...item, id: fresh(item.id) }));
  const copy = structuredClone(source);
  return {
    ...copy,
    ...newEntity(),
    name,
    version: 1,
    origin: 'own',
    codes: renew(copy.codes).map((c) => ({
      ...c,
      groupId: ref(c.groupId),
      replacementCodeId: ref(c.replacementCodeId),
    })),
    groups: renew(copy.groups),
    modifiers: renew(copy.modifiers).map((m) => ({ ...m, codeIds: m.codeIds.map(fresh) })),
    variables: renew(copy.variables),
    antecedents: renew(copy.antecedents),
    consequences: renew(copy.consequences),
  };
}

export type IssueType =
  | 'noName'
  | 'noCodes'
  | 'codeNoName'
  | 'codeNoAbbreviation'
  | 'duplicateName'
  | 'duplicateAbbreviation'
  | 'duplicateShortcut'
  | 'noDefinition'
  | 'pointInDuration'
  | 'stateInEvent'
  | 'tooManyCodes';

export interface Issue {
  type: IssueType;
  /** Un error impedeix observar; un avís només ho desaconsella. */
  level: 'error' | 'warning';
  codeId?: string;
  /** Valor implicat: nom, abreviatura, tecla o nombre de codis. */
  value?: string;
}

export function validateProtocol(p: Protocol): Issue[] {
  const issues: Issue[] = [];
  if (!p.name.trim()) issues.push({ type: 'noName', level: 'error' });
  if (needsCodes(p.method.id) && p.codes.length === 0)
    issues.push({ type: 'noCodes', level: 'error' });

  for (const c of p.codes) {
    if (!c.name.trim()) issues.push({ type: 'codeNoName', level: 'error', codeId: c.id });
    else if (!c.abbreviation.trim())
      issues.push({ type: 'codeNoAbbreviation', level: 'error', codeId: c.id, value: c.name });
  }

  // Dos codis que només es distingeixen per majúscules o accents es confonen en el registre.
  const duplicates = (type: IssueType, pick: (c: BehaviorCode) => string) => {
    const seen = new Set<string>();
    for (const c of p.codes) {
      const value = pick(c).trim();
      const key = plain(value).toLowerCase();
      if (key && seen.has(key)) issues.push({ type, level: 'error', codeId: c.id, value });
      seen.add(key);
    }
  };
  duplicates('duplicateName', (c) => c.name);
  duplicates('duplicateAbbreviation', (c) => c.abbreviation);
  duplicates('duplicateShortcut', (c) => c.shortcut);

  for (const c of p.codes) {
    if (!c.name.trim()) continue;
    const warn = (type: IssueType) =>
      issues.push({ type, level: 'warning', codeId: c.id, value: c.name });
    if (!c.definition.trim()) warn('noDefinition');
    if (p.method.id === 'duration' && c.kind === 'point') warn('pointInDuration');
    if (p.method.id === 'event' && c.kind === 'state') warn('stateInEvent');
  }
  if (p.codes.length > RECOMMENDED_CODES)
    issues.push({ type: 'tooManyCodes', level: 'warning', value: String(p.codes.length) });
  return issues;
}
