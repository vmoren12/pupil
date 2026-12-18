import type { BehaviorEvent, BehaviorFunction, Consequence, Id } from '../domain/types';

/** Un episodi amb els tres termes; `null` és un terme que no es va anotar. */
export interface Episode3 {
  antecedent: Id | null;
  behavior: Id | null;
  consequence: Id | null;
}

export const isAbcEpisode = (e: BehaviorEvent) =>
  e.antecedentId !== null || e.consequenceId !== null;

export const toEpisode = (e: BehaviorEvent): Episode3 => ({
  antecedent: e.antecedentId,
  behavior: e.codeId,
  consequence: e.consequenceId,
});

export interface Contingency {
  id: Id;
  /** Episodis de la conducta amb aquest antecedent o aquesta conseqüència. */
  count: number;
  /** Proporció dels episodis de la conducta: P(x | conducta). */
  given: number;
  /** Proporció en la resta d'episodis: P(x | una altra conducta); null si no n'hi ha. */
  otherwise: number | null;
  /** Proporció en tots els episodis: P(x). */
  overall: number;
}

/**
 * Compara la presència d'un terme quan hi ha la conducta amb la de la resta d'episodis. Els
 * episodis que no tenen anotat el terme no hi compten.
 */
export function contingencies(
  episodes: Episode3[],
  behavior: Id | null,
  term: 'antecedent' | 'consequence',
): Contingency[] {
  const known = episodes.filter((e) => e[term] !== null);
  const own = known.filter((e) => e.behavior === behavior);
  const rest = known.filter((e) => e.behavior !== behavior);
  const count = (rows: Episode3[], id: Id) => rows.filter((e) => e[term] === id).length;
  return [...new Set(known.map((e) => e[term] as Id))]
    .map((id) => ({
      id,
      count: count(own, id),
      given: own.length === 0 ? 0 : count(own, id) / own.length,
      otherwise: rest.length === 0 ? null : count(rest, id) / rest.length,
      overall: count(known, id) / known.length,
    }))
    .sort((a, b) => b.count - a.count || b.overall - a.overall);
}

/** Combinacions d'antecedent, conducta i conseqüència, de la més repetida a la menys. */
export function pathCounts(episodes: Episode3[]): { episode: Episode3; count: number }[] {
  const found = new Map<string, { episode: Episode3; count: number }>();
  for (const episode of episodes) {
    const key = [episode.antecedent, episode.behavior, episode.consequence].join('\n');
    const path = found.get(key) ?? { episode, count: 0 };
    path.count++;
    found.set(key, path);
  }
  return [...found.values()].sort((a, b) => b.count - a.count);
}

export interface Flow {
  from: Id;
  to: Id;
  count: number;
}
/** Enllaços del diagrama antecedent → conducta → conseqüència. */
export function flows(episodes: Episode3[], from: keyof Episode3, to: keyof Episode3): Flow[] {
  const found = new Map<string, Flow>();
  for (const e of episodes) {
    const [a, b] = [e[from], e[to]];
    if (a === null || b === null) continue;
    const key = `${a}\n${b}`;
    const flow = found.get(key) ?? { from: a, to: b, count: 0 };
    flow.count++;
    found.set(key, flow);
  }
  return [...found.values()].sort((x, y) => y.count - x.count);
}

export const FUNCTIONS: BehaviorFunction[] = ['attention', 'escape', 'tangible', 'automatic'];

export interface FunctionShare {
  fn: BehaviorFunction | null;
  count: number;
  share: number;
}

/** Repartiment dels episodis segons la funció associada a cada conseqüència. */
export function functionProfile(
  episodes: Episode3[],
  consequences: Consequence[],
): FunctionShare[] {
  const fnOf = new Map(consequences.map((c) => [c.id, c.fn]));
  const known = episodes.filter((e) => e.consequence !== null);
  return [...FUNCTIONS, null].map((fn) => {
    const count = known.filter((e) => (fnOf.get(e.consequence ?? '') ?? null) === fn).length;
    return { fn, count, share: known.length === 0 ? 0 : count / known.length };
  });
}

export type Evidence = 'weak' | 'moderate' | 'strong';

export interface Hypothesis {
  episodes: number;
  antecedent: Contingency | null;
  consequence: Contingency | null;
  fn: FunctionShare | null;
  evidence: Evidence;
}

/** Amb menys de 10 episodis l'evidència és sempre feble, per clar que sembli el patró. */
export function hypothesize(
  episodes: Episode3[],
  behavior: Id | null,
  consequences: Consequence[],
): Hypothesis {
  const own = episodes.filter((e) => e.behavior === behavior);
  const top = <T extends { count: number }>(rows: T[]): T | null => {
    const best = rows.reduce<T | null>((a, b) => (b.count > (a?.count ?? 0) ? b : a), null);
    return best;
  };
  const antecedent = top(contingencies(episodes, behavior, 'antecedent'));
  const consequence = top(contingencies(episodes, behavior, 'consequence'));
  const fn = top(functionProfile(own, consequences).filter((f) => f.fn !== null));
  const share = fn?.share ?? 0;
  const evidence: Evidence =
    own.length >= 20 && share >= 0.6
      ? 'strong'
      : own.length >= 10 && share >= 0.4
        ? 'moderate'
        : 'weak';
  return { episodes: own.length, antecedent, consequence, fn, evidence };
}
