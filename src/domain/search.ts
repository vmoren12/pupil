const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Cerca sense distingir majúscules ni accents: hi han de ser totes les paraules. */
export function matches(query: string, ...texts: string[]): boolean {
  const text = normalize(texts.join(' '));
  return normalize(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}
