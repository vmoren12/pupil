import { modeOf, scheduledSubject, type SessionBundle } from '../domain/session';
import type { BehaviorCode, Id, Subject } from '../domain/types';
import { mean, median, min, sum } from './stats';

/** Resum descriptiu d'un codi. Els camps que no tenen sentit amb el mètode són null. */
export interface CodeSummary {
  codeId: Id;
  count: number | null;
  ratePerMinute: number | null;
  totalMs: number | null;
  percentTime: number | null;
  meanMs: number | null;
  medianMs: number | null;
  latencyMs: number | null;
  /** Percentatge d'intervals vàlids amb la conducta o, en mostreig de grup, d'alumnes. */
  percentIntervals: number | null;
  /** Mitjana de la valoració d'1 a 5. */
  rating: number | null;
}

export interface Episode {
  start: number;
  end: number;
}

/** Uneix els episodis separats per menys de `mergeGapMs` i descarta els més curts que `minMs`. */
export function mergeEpisodes(episodes: Episode[], mergeGapMs: number, minMs: number): Episode[] {
  const merged: Episode[] = [];
  for (const e of [...episodes].sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last && (e.start < last.end || (mergeGapMs > 0 && e.start - last.end <= mergeGapMs)))
      last.end = Math.max(last.end, e.end);
    else merged.push({ ...e });
  }
  return merged.filter((e) => e.end - e.start >= minMs);
}

/** Temps que s'ha observat un subjecte: tota la sessió o, per torns, només els seus. */
export function exposureMs(
  { session }: SessionBundle,
  subjects: Subject[],
  subjectId: Id | null,
): number {
  const { method } = session.protocol;
  if (method.id !== 'focalRotation' || subjectId === null) return session.effectiveMs;
  const turnMs = method.params.turnMinutes * 60_000;
  let total = 0;
  for (let at = 0; at < session.effectiveMs; at += turnMs)
    if (scheduledSubject(session, subjects, at)?.subject.id === subjectId)
      total += Math.min(turnMs, session.effectiveMs - at);
  return total;
}

/**
 * Episodis d'un codi: els d'estat, units i filtrats segons el mètode; els puntuals no duren res.
 * Els de subjectes diferents poden coincidir en el temps, i per això van en llistes separades.
 */
export function episodesOf(
  { session, events }: SessionBundle,
  code: BehaviorCode,
  subjectId: Id | null = null,
): Episode[][] {
  const { method } = session.protocol;
  const { mergeGapMs, minEpisodeMs } =
    method.id === 'duration' ? method.params : { mergeGapMs: 0, minEpisodeMs: 0 };
  const bySubject = new Map<Id | null, Episode[]>();
  for (const e of events) {
    if (e.codeId !== code.id || (subjectId !== null && e.subjectId !== subjectId)) continue;
    const start = e.startMs;
    const end = Math.max(start, Math.min(e.endMs ?? session.effectiveMs, session.effectiveMs));
    const list = bySubject.get(e.subjectId) ?? [];
    list.push({ start, end: code.kind === 'state' ? end : start });
    bySubject.set(e.subjectId, list);
  }
  return [...bySubject.values()].map((list) =>
    code.kind === 'state'
      ? mergeEpisodes(list, mergeGapMs, minEpisodeMs)
      : list.sort((a, b) => a.start - b.start),
  );
}

/** `subjectId` null vol dir tota la sessió, sense separar subjectes. */
export function summarize(
  bundle: SessionBundle,
  subjects: Subject[],
  subjectId: Id | null = null,
): CodeSummary[] {
  const { session } = bundle;
  const { method, codes } = session.protocol;
  const mode = modeOf(method.id);
  const mine = (x: { subjectId: Id | null }) => subjectId === null || x.subjectId === subjectId;
  const exposure = exposureMs(bundle, subjects, subjectId);
  const valid = bundle.intervals.filter((r) => mine(r) && !r.discarded);

  return codes.map((code) => {
    const empty: CodeSummary = {
      codeId: code.id,
      count: null,
      ratePerMinute: null,
      totalMs: null,
      percentTime: null,
      meanMs: null,
      medianMs: null,
      latencyMs: null,
      percentIntervals: null,
      rating: null,
    };
    if (mode === 'rating')
      return {
        ...empty,
        rating: mean(valid.map((r) => r.counts[code.id]).filter((n) => n !== undefined)),
      };
    if (mode === 'count') {
      const present = method.id === 'plaCheck' ? method.params.studentsPresent : 0;
      const shares = valid.map((r) => r.counts[code.id] ?? 0);
      const average = mean(shares);
      return {
        ...empty,
        percentIntervals: average === null || present === 0 ? null : (average / present) * 100,
      };
    }
    if (mode === 'interval' || mode === 'scan') {
      const marked = valid.filter((r) => r.codeIds.includes(code.id)).length;
      return {
        ...empty,
        count: marked,
        percentIntervals: valid.length === 0 ? null : (marked / valid.length) * 100,
      };
    }

    const bySubject = episodesOf(bundle, code, subjectId);
    const episodes = bySubject.flat();
    const common = {
      ...empty,
      count: episodes.length,
      ratePerMinute: exposure === 0 ? null : episodes.length / (exposure / 60_000),
      latencyMs: min(episodes.map((e) => e.start)),
    };
    if (code.kind === 'point') return common;
    const lengths = episodes.map((e) => e.end - e.start);
    const total = sum(lengths);
    const several = subjectId === null && method.id !== 'focalRotation';
    const available = exposure * (several ? Math.max(1, bySubject.length) : 1);
    return {
      ...common,
      totalMs: total,
      percentTime: available === 0 ? null : (total / available) * 100,
      meanMs: mean(lengths),
      medianMs: median(lengths),
    };
  });
}
