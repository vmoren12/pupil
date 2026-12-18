import { describe as group, expect, test } from 'vitest';
import { contingencies, functionProfile, hypothesize, type Episode3 } from '../../src/analysis/abc';
import { compareObservers, kappa, meetsCriteria } from '../../src/analysis/agreement';
import {
  baselinePairs,
  buildDataset,
  describe,
  groupShare,
  NO_FILTER,
  phaseRuns,
  series,
  timeBands,
} from '../../src/analysis/dataset';
import {
  adjustedResiduals,
  analyzeSequences,
  countTransitions,
  expectedCounts,
  frequentChains,
  stationary,
  yuleQ,
  type Step,
} from '../../src/analysis/sequential';
import {
  comparePhases,
  designWarnings,
  napInterval,
  splitMiddle,
  stability,
  theilSen,
} from '../../src/analysis/singleCase';
import { benjaminiHochberg, normalCdf, sd, spearman } from '../../src/analysis/stats';
import { createCase, createPhase, createSubject } from '../../src/domain/case';
import { createCode, createProtocol } from '../../src/domain/protocol';
import { createEvent, createSession, type SessionBundle } from '../../src/domain/session';
import type { BehaviorEvent, MethodId } from '../../src/domain/types';

// Els valors esperats s'han calculat a mà; el desenvolupament és als comentaris.

const MIN = 60_000;

function fixture(method: MethodId = 'mixed') {
  const protocol = createProtocol('Prova', method);
  const a = createCode('Cridar', [], method);
  const b = { ...createCode('Treballar', [a], method), kind: 'state' as const };
  protocol.codes = [a, b];
  const theCase = createCase('Cas 01', 'student', protocol.id);
  const subject = createSubject(theCase.id, 'A01', 'focal');
  const at = new Date(2026, 0, 12, 9, 0).getTime();
  const bundle = (
    events: Partial<BehaviorEvent>[],
    { minutes = 10, day = 0, phaseId = null as string | null } = {},
  ): SessionBundle => {
    const start = at + day * 86_400_000;
    const session = {
      ...createSession(
        protocol,
        {
          caseId: theCase.id,
          phaseId,
          observer: 'X',
          subjectIds: [subject.id],
          variables: {},
        },
        start,
      ),
      status: 'closed' as const,
      endedAt: start + minutes * MIN,
      effectiveMs: minutes * MIN,
    };
    return {
      session,
      events: events.map((e) => createEvent(session, { subjectId: subject.id, startMs: 0, ...e })),
      intervals: [],
      comments: [],
    };
  };
  return { protocol, a, b, theCase, subject, bundle, at };
}

group('estadística', () => {
  test('desviació, normal, Benjamini-Hochberg i Spearman', () => {
    expect(sd([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(Math.sqrt(32 / 7), 10);
    expect(sd([3])).toBeNull();
    expect(normalCdf(1.96)).toBeCloseTo(0.9750021, 6);
    expect(normalCdf(-1.96)).toBeCloseTo(0.0249979, 6);
    const adjusted = benjaminiHochberg([0.01, 0.04, 0.03, 0.005]);
    [0.02, 0.04, 0.04, 0.02].forEach((p, i) => {
      expect(adjusted[i]).toBeCloseTo(p, 10);
    });
    expect(spearman([1, 2, 3, 4], [2, 4, 6, 100])).toBeCloseTo(1, 10);
    expect(spearman([1, 2, 3], [5, 5, 5])).toBeNull();
  });
});

group('cas únic', () => {
  test('tendència i estabilitat', () => {
    // Pendents: 1; (4−1)/2 = 1,5; 2. Mediana 1,5. Residus: 1; 0,5; 1.
    expect(theilSen([1, 2, 4])).toEqual({ slope: 1.5, intercept: 1 });
    // Meitats [2 4 3] i [5 6 8]: medianes 3 i 6, separades 3 sessions.
    expect(splitMiddle([2, 4, 3, 5, 6, 8])).toEqual({ slope: 1, intercept: 2 });
    // Mediana 11, franja de 8,25 a 13,75: hi cauen 3 de 4.
    expect(stability([10, 10, 12, 20])).toBe(75);
  });

  test('índexs de solapament quan es vol reduir la conducta', () => {
    const c = comparePhases([10, 12, 11], [6, 11, 5, 4], 'decrease');
    expect(c?.pnd).toBe(75);
    expect(c?.pem).toBe(75);
    // 12 parells: 9 victòries de 6, 5 i 4; l'11 en guanya un, n'empata un i en perd un.
    expect(c?.nap).toBe(10.5 / 12);
    // S(A,B) = 9; la línia base empitjora (S = −1 en sentit de millora): (9 + 1) / 12.
    expect(c?.tauU).toBeCloseTo(10 / 12, 10);
    expect(c?.immediacy).toBeCloseTo(22 / 3 - 11, 10);
    expect(c?.medianChange).toBe(5.5 - 11);
  });

  test('l’interval del NAP conté l’estimació i no s’esfondra als extrems', () => {
    const [low, high] = napInterval(0.875, 3, 4);
    expect(low).toBeLessThan(0.875);
    expect(high).toBeGreaterThan(0.875);
    expect(high).toBeLessThanOrEqual(1);
    const [allLow, allHigh] = napInterval(1, 5, 5);
    expect(allHigh).toBe(1);
    expect(allLow).toBeGreaterThan(0.6);
    expect(allLow).toBeLessThan(0.95);
  });

  test('avisos del disseny', () => {
    expect(designWarnings([5, 5], [1, 1, 1], 'decrease')).toEqual(['fewPoints']);
    expect(designWarnings([9, 6, 3], [1, 1, 1], 'decrease')).toEqual([
      'unstableBaseline',
      'improvingBaseline',
    ]);
    expect(designWarnings([10, 11, 10], [1, 1, 1], 'decrease')).toEqual([]);
  });
});

const steps = (text: string): Step[] =>
  [...text].map((c, i) => ({ code: c.charCodeAt(0) - 65, at: i * 1000 }));

group('anàlisi seqüencial', () => {
  const options = { lag: 1, excludeSelf: false, maxGapMs: null, correction: 'bh' } as const;

  test('recompte, retard i temps màxim', () => {
    const counts = countTransitions([steps('ABABACAB')], 3, options);
    expect(counts).toEqual([
      [0, 3, 1],
      [2, 0, 0],
      [1, 0, 0],
    ]);
    expect(countTransitions([steps('ABABACAB')], 3, { ...options, lag: 2 })[0]).toEqual([3, 0, 0]);
    expect(countTransitions([steps('AB')], 2, { ...options, maxGapMs: 999 })[0]).toEqual([0, 0]);
    // Les sessions no s'encadenen: de la B d'una a l'A de la següent no hi ha transició.
    expect(countTransitions([steps('AB'), steps('AB')], 2, options)).toEqual([
      [0, 2],
      [0, 0],
    ]);
  });

  test('sense zeros estructurals, el residu és el de la fórmula clàssica', () => {
    const observed = countTransitions([steps('ABABACAB')], 3, options);
    const z = adjustedResiduals(observed, expectedCounts(observed, false));
    // e = 4·3/7; z = (3 − e) / √(e · (1 − 4/7) · (1 − 3/7)) = 1,984
    const e = 12 / 7;
    expect(z[0]?.[1]).toBeCloseTo((3 - e) / Math.sqrt(e * (3 / 7) * (4 / 7)), 8);
    expect(yuleQ(observed, 0, 1)).toBe(1);
  });

  test('amb la diagonal impossible, les esperades respecten els totals', () => {
    const observed = [
      [0, 10, 5],
      [8, 0, 4],
      [6, 3, 0],
    ];
    const e = expectedCounts(observed, true);
    expect(e.map((r, i) => r[i])).toEqual([0, 0, 0]);
    expect((e[0]?.[1] ?? 0) + (e[0]?.[2] ?? 0)).toBeCloseTo(15, 6);
    expect((e[1]?.[0] ?? 0) + (e[2]?.[0] ?? 0)).toBeCloseTo(14, 6);
    // Amb 3 codis i la diagonal fora queda 1 grau de llibertat: tots els residus valen el mateix.
    const z = adjustedResiduals(observed, e).flat();
    const sizes = z.filter((x) => x !== null).map((x) => Math.abs(x));
    expect(sizes).toHaveLength(6);
    for (const x of sizes) expect(x).toBeCloseTo(sizes[0] ?? 0, 5);
  });

  test('distribució estacionària i cadenes freqüents', () => {
    const table = analyzeSequences([], 2, options);
    const p = (probability: number) => ({
      observed: 0,
      expected: 0,
      z: null,
      p: null,
      q: null,
      probability,
    });
    // π = π P amb P = [0,9 0,1; 0,5 0,5] dona π = (5/6, 1/6).
    const pi = stationary({
      ...table,
      total: 200,
      rows: [100, 100],
      columns: [140, 60],
      cells: [
        [p(0.9), p(0.1)],
        [p(0.5), p(0.5)],
      ],
    });
    expect(pi[0]).toBeCloseTo(5 / 6, 6);
    expect(frequentChains([steps('ABCABC')], true)).toEqual([{ codes: [0, 1, 2], count: 2 }]);
  });

  test('50.000 esdeveniments en menys d’un segon', () => {
    const long = Array.from({ length: 50_000 }, (_, i) => ({
      code: (i * 7 + (i % 5)) % 12,
      at: i,
    }));
    const start = performance.now();
    analyzeSequences([long], 12, { ...options, excludeSelf: true });
    frequentChains([long], true);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

group('ABC', () => {
  const episode = (antecedent: string, behavior: string, consequence: string): Episode3 => ({
    antecedent,
    behavior,
    consequence,
  });
  const episodes = [
    episode('demanda', 'crit', 'escapar'),
    episode('demanda', 'crit', 'escapar'),
    episode('soroll', 'crit', 'atenció'),
    episode('demanda', 'plor', 'atenció'),
  ];
  const consequences = [
    { id: 'escapar', label: '', fn: 'escape' as const },
    { id: 'atenció', label: '', fn: 'attention' as const },
  ];

  test('probabilitats condicionals', () => {
    const [first] = contingencies(episodes, 'crit', 'consequence');
    expect(first).toEqual({ id: 'escapar', count: 2, given: 2 / 3, otherwise: 0, overall: 0.5 });
    const [cause] = contingencies(episodes, 'crit', 'antecedent');
    expect(cause).toEqual({ id: 'demanda', count: 2, given: 2 / 3, otherwise: 1, overall: 0.75 });
  });

  test('amb menys de 10 episodis l’evidència és feble encara que el patró sigui clar', () => {
    const h = hypothesize(episodes, 'crit', consequences);
    expect(h.fn).toMatchObject({ fn: 'escape', count: 2 });
    expect(h.evidence).toBe('weak');
    const many = Array.from({ length: 20 }, () => episode('demanda', 'crit', 'escapar'));
    expect(hypothesize(many, 'crit', consequences).evidence).toBe('strong');
    expect(functionProfile(many, consequences)[1]?.share).toBe(1);
  });
});

group('acord entre observadors', () => {
  test('kappa', () => {
    // po = 35/50; pe = (25·30 + 25·20) / 50² = 0,5; (0,7 − 0,5) / 0,5 = 0,4
    expect(
      kappa([
        [20, 5],
        [10, 15],
      ]),
    ).toBeCloseTo(0.4, 10);
  });

  test('registre continu: aparella dins de la tolerància', () => {
    const { a, b, bundle } = fixture();
    const first = bundle(
      [
        { codeId: a.id, startMs: 1000 },
        { codeId: a.id, startMs: 20_000 },
        { codeId: a.id, startMs: 45_000 },
        { codeId: b.id, startMs: 30_000, endMs: 40_000 },
      ],
      { minutes: 1 },
    );
    const second = bundle(
      [
        { codeId: a.id, startMs: 2500 },
        { codeId: a.id, startMs: 29_500 },
        { codeId: b.id, startMs: 31_000, endMs: 39_000 },
      ],
      { minutes: 1 },
    );
    const options = { toleranceMs: 2000, binMs: 10_000, offsetMs: 0 };
    const result = compareObservers(first, second, options);
    const shout = result.perCode[0];
    expect(shout?.totalCount).toBeCloseTo((2 / 3) * 100, 10);
    // Intervals de 10 s. A: 1 0 1 0 1 0. B: 1 0 1 0 0 0. Coincideixen 5 de 6.
    expect(shout?.intervalByInterval).toBeCloseTo((5 / 6) * 100, 10);
    expect(shout?.scored).toBeCloseTo((2 / 3) * 100, 10);
    expect(shout?.unscored).toBeCloseTo(75, 10);
    expect(shout && meetsCriteria(shout)).toBe(true);
    expect(result.perCode[1]?.totalDuration).toBe(80);
    expect(result.perCode[1]?.meanDurationPerOccurrence).toBe(80);
    // Parells: crit-crit, treball-treball, dos crits només d'A i un només de B.
    expect(result.confusion.matrix).toEqual([
      [1, 0, 2],
      [0, 1, 0],
      [1, 0, 0],
    ]);
    expect(result.confusion.agreement).toBe(40);
    // Amb el mateix registre, l'acord és total.
    const same = compareObservers(first, first, options);
    expect(same.confusion.agreement).toBe(100);
    expect(same.perCode[0]?.kappa).toBeCloseTo(1, 10);
  });
});

group('conjunt de dades', () => {
  test('descripció amb sessions de durada diferent', () => {
    const { a, b, theCase, subject, bundle } = fixture();
    const data = buildDataset(
      theCase,
      [
        bundle([
          { codeId: a.id, startMs: 60_000 },
          { codeId: a.id, startMs: 90_000 },
          { codeId: b.id, startMs: 0, endMs: 120_000 },
        ]),
        bundle([{ codeId: a.id, startMs: 180_000 }], { minutes: 20, day: 1 }),
      ],
      [subject],
      [],
      NO_FILTER,
    );
    const shout = describe(data, a);
    expect(shout.count).toBe(3);
    expect(shout.ratePerMinute).toBeCloseTo(3 / 30, 10);
    expect(shout.latencyMs).toBe(120_000);
    expect(shout.irtMeanMs).toBe(30_000);
    expect(describe(data, b).percentTime).toBeCloseTo((2 / 30) * 100, 10);
    const grid = timeBands(data, a.id);
    expect(grid.bands).toEqual([540]);
    expect(grid.cells[0]?.map((c) => c?.count)).toEqual([2, 1]);
  });

  test('les sessions simultànies compten una sola vegada', () => {
    const { a, theCase, subject, bundle } = fixture();
    const [x, y] = [bundle([{ codeId: a.id }]), bundle([{ codeId: a.id }])];
    x.session.simultaneousId = 'parella';
    y.session.simultaneousId = 'parella';
    expect(buildDataset(theCase, [x, y], [subject], [], NO_FILTER).bundles).toHaveLength(1);
  });

  test('fases seguides i comparacions A-B', () => {
    const { a, theCase, subject, bundle } = fixture();
    const phases = ['A', 'B', 'A2', 'B2'].map((l) => createPhase(theCase.id, l, ''));
    const all = phases.flatMap((p, i) =>
      [0, 1].map((k) => bundle([{ codeId: a.id }], { day: i * 2 + k, phaseId: p.id })),
    );
    const data = buildDataset(theCase, all, [subject], phases, NO_FILTER);
    const runs = phaseRuns(series(data, a, 'count'), phases);
    expect(runs.map((r) => [r.phase?.label, r.points.length])).toEqual([
      ['A', 2],
      ['B', 2],
      ['A2', 2],
      ['B2', 2],
    ]);
    expect(baselinePairs(runs).map((p) => p.map((r) => r.phase?.label))).toEqual([
      ['A', 'B'],
      ['A2', 'B2'],
    ]);
  });

  test('percentatge del grup minut a minut', () => {
    const { a, theCase, subject, protocol, bundle } = fixture('plaCheck');
    if (protocol.method.id === 'plaCheck') protocol.method.params.studentsPresent = 20;
    const b = bundle([]);
    b.intervals = [10, 15].map((n, index) => ({
      id: String(index),
      createdAt: 0,
      updatedAt: 0,
      deletedAt: null,
      sessionId: b.session.id,
      subjectId: null,
      index,
      codeIds: [],
      counts: { [a.id]: n },
      discarded: false,
    }));
    const data = buildDataset(theCase, [b], [subject], [], NO_FILTER);
    expect(groupShare(data, [a.id])).toEqual([
      { minute: 0, percent: 50 },
      { minute: 1, percent: 75 },
    ]);
  });
});
