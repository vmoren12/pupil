import type { CodeKind, Method, MethodId, MethodParams } from './types';

export const METHOD_GROUPS = [
  { id: 'continuous', methods: ['mixed', 'event', 'duration'] },
  { id: 'interval', methods: ['momentary', 'partialInterval', 'wholeInterval'] },
  { id: 'multi', methods: ['plaCheck', 'scan', 'focalRotation', 'comparison'] },
  { id: 'abc', methods: ['abc', 'abcNarrative', 'rating'] },
] as const satisfies { id: string; methods: MethodId[] }[];

const interval = { intervalSeconds: 15, recordSeconds: 0, intervalCount: 80 };

const DEFAULTS: MethodParams = {
  event: { sessionMinutes: 20 },
  duration: { sessionMinutes: 20, minEpisodeMs: 0, mergeGapMs: 0 },
  mixed: { sessionMinutes: 20 },
  partialInterval: interval,
  wholeInterval: interval,
  momentary: interval,
  plaCheck: { intervalSeconds: 60, studentsPresent: 25 },
  scan: { intervalSeconds: 60, order: 'fixed' },
  focalRotation: { turnMinutes: 5, order: 'fixed' },
  comparison: { intervalSeconds: 15, everyNIntervals: 5 },
  abc: {},
  abcNarrative: {},
  rating: {
    anchors: ['Gens', 'Poc', 'A estones', 'Força', 'Molt'],
    slots: ['Tota la sessió'],
  },
};

export function defaultMethod(id: MethodId): Method {
  return { id, params: structuredClone(DEFAULTS[id]) } as Method;
}

/** Tipus que es proposa per a un codi nou segons el mètode. */
export function defaultKind(method: MethodId): CodeKind {
  return method === 'duration' ? 'state' : 'point';
}

/** L'ABC narratiu es pot fer servir sense cap codi definit. */
export function needsCodes(method: MethodId): boolean {
  return method !== 'abcNarrative';
}
