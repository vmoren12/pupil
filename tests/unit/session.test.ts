import { describe, expect, it } from 'vitest';
import { median } from '../../src/analysis/stats';
import { mergeEpisodes, summarize } from '../../src/analysis/summary';
import { createSubject } from '../../src/domain/case';
import { etogramRows } from '../../src/domain/marks';
import { defaultMethod } from '../../src/domain/methods';
import { createCode, createProtocol } from '../../src/domain/protocol';
import {
  absoluteAt,
  applyChanges,
  closeFinishedTurns,
  closeOpenStates,
  comparisonSubject,
  completedIntervals,
  createEvent,
  createSession,
  editInterval,
  effectiveAt,
  fillComparison,
  fillIntervals,
  formatClock,
  intervalTiming,
  invert,
  isOpen,
  markIndex,
  parseClock,
  pause,
  recoverGap,
  reopen,
  resume,
  scheduledSubject,
  tapCode,
  toggleInInterval,
  undoChanges,
  type SessionBundle,
} from '../../src/domain/session';
import type { BehaviorCode, CodeKind, Method, MethodId, Subject } from '../../src/domain/types';

const T0 = 1_800_000_000_000;
const MIN = 60_000;

const withParams = <I extends MethodId>(
  id: I,
  params: Partial<Extract<Method, { id: I }>['params']>,
): Method => {
  const method = defaultMethod(id);
  return { ...method, params: { ...method.params, ...params } } as Method;
};

/** Sessió nova amb els codis «A», «B»… del tipus indicat. */
function start(
  method: Method,
  kinds: CodeKind[],
  subjects: Subject[] = [],
): { bundle: SessionBundle; codes: BehaviorCode[] } {
  const protocol = createProtocol('Prova', method.id);
  protocol.method = method;
  kinds.forEach((kind, i) => {
    const name = String.fromCharCode(65 + i);
    protocol.codes.push({ ...createCode(name, protocol.codes, method.id), kind });
  });
  const session = createSession(
    protocol,
    {
      caseId: 'cas',
      phaseId: null,
      observer: '',
      subjectIds: subjects.map((s) => s.id),
      variables: {},
    },
    T0,
  );
  return {
    bundle: { session, events: [], intervals: [], comments: [] },
    codes: session.protocol.codes,
  };
}

const at = (codes: BehaviorCode[], i: number): BehaviorCode => {
  const code = codes[i];
  if (!code) throw new Error(`falta el codi ${String(i)}`);
  return code;
};
const tap = (b: SessionBundle, code: BehaviorCode, ms: number, subject: string | null = null) =>
  applyChanges(b, tapCode(b, code, subject, ms));
const finished = (b: SessionBundle, ms: number): SessionBundle => {
  const closed = applyChanges(b, closeOpenStates(b, ms));
  return { ...closed, session: { ...b.session, effectiveMs: ms, endedAt: T0 + ms } };
};

describe('rellotge', () => {
  const { session } = start(defaultMethod('event'), ['point']).bundle;

  it('no compta les pauses, tampoc la que encara dura', () => {
    let s = pause(session, T0 + 10_000);
    expect(effectiveAt(s, T0 + 50_000)).toBe(10_000);
    s = resume(s, T0 + 30_000);
    expect(effectiveAt(s, T0 + 50_000)).toBe(30_000);
    s = pause(s, T0 + 50_000);
    expect(effectiveAt(s, T0 + 90_000)).toBe(30_000);
    expect(s.pauses.map((p) => p.atMs)).toEqual([10_000, 30_000]);
  });
  it('converteix el temps de la sessió en hora real', () => {
    const s = resume(pause(session, T0 + 10_000), T0 + 30_000);
    expect(absoluteAt(s, 5_000)).toBe(T0 + 5_000);
    expect(absoluteAt(s, 20_000)).toBe(T0 + 40_000);
  });
  it('pausar dues vegades no obre dues pauses', () => {
    expect(pause(pause(session, T0 + 1), T0 + 2).pauses).toHaveLength(1);
  });
  it('el temps amb l’app tancada no compta', () => {
    const s = recoverGap(session, T0 + 20_000, T0 + 600_000);
    expect(effectiveAt(s, T0 + 605_000)).toBe(25_000);
  });
  it('si ja era en pausa en tancar-se, continua en pausa', () => {
    const paused = pause(session, T0 + 5_000);
    expect(recoverGap(paused, T0 + 20_000, T0 + 60_000)).toBe(paused);
  });
  it('continuar una sessió acabada no afegeix el temps del mig', () => {
    const closed = { ...session, endedAt: T0 + MIN, effectiveMs: MIN, status: 'closed' as const };
    const s = reopen(closed, T0 + 10 * MIN);
    expect(s.status).toBe('running');
    expect(effectiveAt(s, T0 + 11 * MIN)).toBe(2 * MIN);
  });
  it('llegeix i escriu hores', () => {
    expect(formatClock(65_000)).toBe('1:05');
    expect(formatClock(3_605_000)).toBe('1:00:05');
    expect(formatClock(-5)).toBe('0:00');
    expect(parseClock('1:15')).toBe(75_000);
    expect(parseClock('1:02:03')).toBe(3_723_000);
    expect(parseClock('7,5')).toBe(7_500);
    for (const wrong of ['', '1:75', 'abc', '1:2:3:4', '-3']) expect(parseClock(wrong)).toBeNull();
  });
});

describe('registre continu', () => {
  it('un estat s’obre i es tanca; un codi puntual crea un esdeveniment cada cop', () => {
    const { bundle, codes } = start(defaultMethod('mixed'), ['state', 'point']);
    let b = tap(bundle, at(codes, 0), 1_000);
    b = tap(tap(b, at(codes, 1), 2_000), at(codes, 1), 2_000);
    b = tap(b, at(codes, 0), 4_000);
    expect(b.events.map((e) => [e.startMs, e.endMs])).toEqual([
      [1_000, 4_000],
      [2_000, null],
      [2_000, null],
    ]);
  });

  it('en un grup excloent, obrir un estat tanca l’altre; si és exhaustiu, no queda mai buit', () => {
    const { bundle, codes } = start(defaultMethod('duration'), ['state', 'state']);
    const { protocol } = bundle.session;
    protocol.groups = [{ id: 'g', name: 'Grup', exclusive: true, exhaustive: true }];
    codes.forEach((c) => (c.groupId = 'g'));
    const b = tap(tap(bundle, at(codes, 0), 0), at(codes, 1), 5_000);
    expect(b.events.map((e) => e.endMs)).toEqual([5_000, null]);
    expect(tapCode(b, at(codes, 1), null, 9_000)).toEqual([]);
  });

  it('els estats de cada alumne són independents', () => {
    const { bundle, codes } = start(defaultMethod('duration'), ['state']);
    const b = tap(tap(bundle, at(codes, 0), 0, 's1'), at(codes, 0), 3_000, 's2');
    expect(b.events.every((e) => isOpen(e, b.session.protocol))).toBe(true);
    expect(closeOpenStates(b, 5_000, 's1')).toHaveLength(1);
  });

  it('desfer torna exactament a l’estat anterior', () => {
    const { bundle, codes } = start(defaultMethod('duration'), ['state']);
    const opened = tap(bundle, at(codes, 0), 1_000);
    const changes = tapCode(opened, at(codes, 0), null, 4_000);
    const closed = applyChanges(opened, changes);
    expect(applyChanges(closed, invert(changes))).toEqual(opened);
    expect(applyChanges(closed, undoChanges(closed, changes))).toEqual(opened);
  });

  it('desfer conserva el que s’ha escrit després de l’acció', () => {
    const { bundle, codes } = start(defaultMethod('duration'), ['state']);
    const opened = tap(bundle, at(codes, 0), 1_000);
    const changes = tapCode(opened, at(codes, 0), null, 4_000);
    const closed = applyChanges(opened, changes);
    const noted = { ...closed, events: closed.events.map((e) => ({ ...e, comment: 'Nota' })) };
    const undone = applyChanges(noted, undoChanges(noted, changes));
    expect(undone.events[0]).toMatchObject({ endMs: null, comment: 'Nota' });
  });

  it('per torns, un estat obert s’acaba amb el torn encara que l’app hagi dormit', () => {
    const { bundle, codes } = start(withParams('focalRotation', { turnMinutes: 1 }), ['state']);
    const b = tap(bundle, at(codes, 0), 50_000, 's1');
    expect(closeFinishedTurns(b, MIN, 59_000)).toEqual([]);
    const done = applyChanges(b, closeFinishedTurns(b, MIN, 5 * MIN));
    expect(done.events[0]?.endMs).toBe(MIN);
  });
});

describe('torns', () => {
  const subjects = ['A01', 'A02', 'A03'].map((c) => createSubject('cas', c, 'comparison'));

  it('en ordre fix, cada alumne té el seu torn i torna a començar', () => {
    const method = withParams('focalRotation', { turnMinutes: 2, order: 'fixed' });
    const { session } = start(method, ['point'], subjects).bundle;
    const who = (ms: number) => scheduledSubject(session, subjects, ms);
    expect([0, 2, 4, 6].map((m) => who(m * MIN)?.subject.code)).toEqual([
      'A01',
      'A02',
      'A03',
      'A01',
    ]);
    expect(who(3 * MIN)?.nextInMs).toBe(MIN);
    expect(scheduledSubject(session, [], 0)).toBeNull();
  });

  it('en ordre aleatori, cada ronda passa per tothom i l’ordre no canvia en tornar-hi', () => {
    const method = withParams('focalRotation', { turnMinutes: 1, order: 'random' });
    const { session } = start(method, ['point'], subjects).bundle;
    const round = () =>
      [3, 4, 5].map((m) => scheduledSubject(session, subjects, m * MIN)?.subject.code);
    expect([...round()].sort()).toEqual(['A01', 'A02', 'A03']);
    expect(round()).toEqual(round());
  });

  it('la comparació alterna l’alumne focal amb els altres', () => {
    const [focal, ...others] = subjects;
    const roster = [{ ...focal, role: 'focal' } as Subject, ...others];
    const method = withParams('comparison', { everyNIntervals: 3 });
    const order = [0, 1, 2, 3, 4, 5].map((i) => comparisonSubject(method, roster, i)?.code);
    expect(order).toEqual(['A01', 'A01', 'A02', 'A01', 'A01', 'A03']);
  });
});

describe('intervals', () => {
  it('segueix l’interval en marxa o l’últim acabat, segons el mètode', () => {
    const params = { intervalSeconds: 10, recordSeconds: 5, intervalCount: 3 };
    const partial = intervalTiming(withParams('partialInterval', params));
    const whole = intervalTiming(withParams('wholeInterval', params));
    if (!partial || !whole) throw new Error('falta el temps');
    expect([0, 9_999, 15_000, 999_000].map((ms) => markIndex(partial, ms))).toEqual([0, 0, 1, 2]);
    expect([0, 9_999, 10_000, 24_999, 25_000].map((ms) => markIndex(whole, ms))).toEqual([
      -1, -1, 0, 0, 1,
    ]);
    expect(completedIntervals(whole, 999_000)).toBe(3);
    expect(intervalTiming(defaultMethod('event'))).toBeNull();
  });

  it('marcar i desmarcar deixa l’interval sense codis; en escombrat només n’hi cap un', () => {
    const { bundle, codes } = start(defaultMethod('partialInterval'), ['point', 'point']);
    const mark = (b: SessionBundle, i: number, single: boolean) =>
      applyChanges(b, [
        editInterval(b, null, 0, toggleInInterval(b.session.protocol, at(codes, i), single)),
      ]);
    const both = mark(mark(bundle, 0, false), 1, false);
    expect(both.intervals).toHaveLength(1);
    expect(both.intervals[0]?.codeIds).toHaveLength(2);
    expect(mark(mark(bundle, 0, true), 1, true).intervals[0]?.codeIds).toEqual([at(codes, 1).id]);
    expect(mark(mark(bundle, 0, false), 0, false).intervals[0]?.codeIds).toEqual([]);
  });

  it('en acabar, un interval sense marca és absència, o no observat si n’hi ha dubte', () => {
    const params = { intervalSeconds: 10, recordSeconds: 0, intervalCount: 4 };
    const one = createSubject('cas', 'A01', 'focal');
    const two = createSubject('cas', 'A02', 'comparison');
    const fill = (subjects: Subject[]) => {
      const { bundle } = start(withParams('momentary', params), ['point'], subjects);
      return applyChanges(bundle, fillIntervals(bundle, 35_000)).intervals;
    };
    expect(fill([one]).map((r) => r.discarded)).toEqual([false, false, false]);
    expect(fill([one, two]).map((r) => r.discarded)).toEqual(Array(6).fill(true));
  });

  it('en comparació, cada interval buit s’atribueix a qui tocava', () => {
    const subjects = [
      createSubject('cas', 'A01', 'focal'),
      createSubject('cas', 'A02', 'comparison'),
    ];
    const method = withParams('comparison', { intervalSeconds: 10, everyNIntervals: 2 });
    const { bundle } = start(method, ['point'], subjects);
    const filled = applyChanges(bundle, fillComparison(bundle, subjects, 40_000)).intervals;
    expect(filled.map((r) => r.subjectId)).toEqual([0, 1, 0, 1].map((i) => subjects[i]?.id));
  });
});

/** Valors calculats a mà a partir dels esdeveniments de cada cas. */
describe('resum', () => {
  it('freqüència, taxa, durada, percentatge, mitjana, mediana i latència', () => {
    const { bundle, codes } = start(defaultMethod('mixed'), ['state', 'point']);
    const state = at(codes, 0);
    const point = at(codes, 1);
    let b = bundle;
    // Estats: 10–30 s, 60–70 s i 100 s fins al final (120 s) = 20 + 10 + 20 = 50 s.
    for (const s of [10, 30, 60, 70, 100]) b = tap(b, state, s * 1000);
    for (const s of [5, 15, 90]) b = tap(b, point, s * 1000);
    const [first, second] = summarize(finished(b, 120_000), []);
    expect(first).toMatchObject({
      count: 3,
      ratePerMinute: 1.5,
      totalMs: 50_000,
      medianMs: 20_000,
      latencyMs: 10_000,
    });
    expect(first?.percentTime).toBeCloseTo(41.667, 3);
    expect(first?.meanMs).toBeCloseTo(16_666.67, 1);
    expect(second).toMatchObject({ count: 3, ratePerMinute: 1.5, latencyMs: 5_000, totalMs: null });
  });

  it('una sessió sense esdeveniments dona zeros i buits, no errors', () => {
    const { bundle } = start(defaultMethod('mixed'), ['state', 'point']);
    const [state, point] = summarize(finished(bundle, MIN), []);
    expect(state).toMatchObject({ count: 0, totalMs: 0, percentTime: 0, meanMs: null });
    expect(point).toMatchObject({ count: 0, ratePerMinute: 0, latencyMs: null });
  });

  it('una sessió de durada zero no divideix per zero', () => {
    const { bundle, codes } = start(defaultMethod('mixed'), ['point', 'state']);
    const rows = summarize(finished(tap(bundle, at(codes, 0), 0), 0), []);
    expect(rows[0]).toMatchObject({ count: 1, ratePerMinute: null });
    expect(rows[1]?.percentTime).toBeNull();
  });

  it('el percentatge no passa del 100% amb diversos alumnes alhora', () => {
    const { bundle, codes } = start(defaultMethod('duration'), ['state']);
    const b = tap(tap(bundle, at(codes, 0), 0, 's1'), at(codes, 0), 0, 's2');
    const done = finished(b, MIN);
    expect(summarize(done, [])[0]).toMatchObject({ count: 2, percentTime: 100 });
    expect(summarize(done, [], 's1')[0]).toMatchObject({ count: 1, percentTime: 100 });
  });

  it('uneix episodis propers i descarta els breus', () => {
    const list = [
      { start: 0, end: 5 },
      { start: 7, end: 10 },
      { start: 30, end: 31 },
    ];
    expect(mergeEpisodes(list, 2, 0)).toEqual([
      { start: 0, end: 10 },
      { start: 30, end: 31 },
    ]);
    expect(mergeEpisodes(list, 2, 5)).toEqual([{ start: 0, end: 10 }]);
    expect(mergeEpisodes(list, 0, 0)).toHaveLength(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });

  it('el percentatge d’intervals no compta els descartats', () => {
    const { bundle, codes } = start(defaultMethod('partialInterval'), ['point']);
    const id = at(codes, 0).id;
    const rows = [{ codeIds: [id] }, { codeIds: [id] }, {}, { discarded: true }];
    const b = rows.reduce(
      (acc, patch, i) => applyChanges(acc, [editInterval(acc, null, i, () => patch)]),
      bundle,
    );
    const [only] = summarize(finished(b, MIN), []);
    expect(only?.count).toBe(2);
    expect(only?.percentIntervals).toBeCloseTo(66.667, 3);
  });

  it('mostreig de grup: mitjana dels recomptes sobre els presents', () => {
    const { bundle, codes } = start(withParams('plaCheck', { studentsPresent: 20 }), ['point']);
    const id = at(codes, 0).id;
    const b = [10, 20].reduce(
      (acc, n, i) =>
        applyChanges(acc, [editInterval(acc, null, i, () => ({ counts: { [id]: n } }))]),
      bundle,
    );
    expect(summarize(finished(b, MIN), [])[0]?.percentIntervals).toBe(75);
  });

  it('per torns, la taxa d’un alumne fa servir només el temps dels seus torns', () => {
    const subjects = ['A01', 'A02'].map((c) => createSubject('cas', c, 'comparison'));
    const id = subjects[0]?.id ?? '';
    const method = withParams('focalRotation', { turnMinutes: 1, order: 'fixed' });
    const { bundle, codes } = start(method, ['point'], subjects);
    let b = bundle;
    for (const s of [1, 2, 3, 130]) b = tap(b, at(codes, 0), s * 1000, id);
    // Sessió de 2,5 min: A01 en té 1 + 0,5.
    const [row] = summarize(finished(b, 150_000), subjects, id);
    expect(row?.ratePerMinute).toBeCloseTo(4 / 1.5, 6);
  });
});

describe('etograma', () => {
  it('dibuixa els estats oberts fins ara i els intervals amb la durada del mètode', () => {
    const { bundle, codes } = start(defaultMethod('mixed'), ['state', 'point']);
    const b = tap(tap(bundle, at(codes, 0), 1_000), at(codes, 1), 2_000);
    const rows = etogramRows(b, [], 5_000);
    expect(rows.map((r) => r.marks.map((m) => [m.start, m.end]))).toEqual([
      [[1_000, 5_000]],
      [[2_000, null]],
    ]);
  });

  it('en escombrat hi ha una fila per alumne', () => {
    const subjects = ['A01', 'A02'].map((c) => createSubject('cas', c, 'comparison'));
    const { bundle, codes } = start(
      withParams('scan', { intervalSeconds: 60 }),
      ['point'],
      subjects,
    );
    const id = subjects[1]?.id ?? null;
    const b = applyChanges(bundle, [
      editInterval(bundle, id, 2, () => ({ codeIds: [at(codes, 0).id] })),
    ]);
    const rows = etogramRows(b, subjects, 0);
    expect(rows.map((r) => [r.name, r.marks.length])).toEqual([
      ['A01', 0],
      ['A02', 1],
    ]);
    expect(rows[1]?.marks[0]).toMatchObject({ start: 120_000, fixed: true });
  });

  it('un esdeveniment retrospectiu es pot crear amb l’hora que li toca', () => {
    const { session } = start(defaultMethod('abc'), ['point']).bundle;
    expect(createEvent(session, { startMs: 3_000 }).at).toBe(T0 + 3_000);
  });
});
