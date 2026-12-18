import { todayLocal } from './case';
import { random } from './session';
import { TEMPLATES } from './templates';
import type {
  BehaviorEvent,
  Case,
  Entity,
  Id,
  IntervalRecord,
  Phase,
  Protocol,
  Session,
  Subject,
} from './types';

/**
 * Dades inventades per veure què en surt, de l'app: dos casos i dotze sessions. Els
 * identificadors porten un prefix propi perquè es puguin esborrar d'un sol cop.
 */
const PREFIX = 'exemple-';
export const EXAMPLE_CASES = [`${PREFIX}alumne`, `${PREFIX}pati`] as const;
export const isExample = (id: Id) => id.startsWith(PREFIX);

const DAY = 86_400_000;
const MIN = 60_000;

type Weights<T extends string> = [T, number][];
function choose<T extends string>(next: () => number, options: Weights<T>): T {
  let left = next() * options.reduce((n, [, w]) => n + w, 0);
  for (const [value, weight] of options) if ((left -= weight) <= 0) return value;
  return (options.at(-1) as [T, number])[0];
}

interface Content {
  cases: Case[];
  subjects: Subject[];
  phases: Phase[];
  sessions: Session[];
  events: BehaviorEvent[];
  intervals: IntervalRecord[];
}

/** `now` fixa les dates: les sessions queden repartides en les quatre setmanes anteriors. */
export function exampleData(now: number): Content {
  const entity = (name: string, at = now): Entity => ({
    id: PREFIX + name,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  });
  const template = (slug: string) =>
    TEMPLATES.find((p) => p.id === `builtin:${slug}`) as unknown as Protocol;

  /** El dia feiner número `n`, comptant enrere des d'ahir, a l'hora indicada. */
  const workday = (n: number, hour: number, minute = 0): number => {
    const day = new Date(now - DAY);
    for (let left = n; ; day.setDate(day.getDate() - 1))
      if (day.getDay() % 6 !== 0 && left-- === 0) break;
    return day.setHours(hour, minute, 0, 0);
  };

  const content: Content = {
    cases: [],
    subjects: [],
    phases: [],
    sessions: [],
    events: [],
    intervals: [],
  };
  const session = (
    name: string,
    protocol: Protocol,
    patch: Pick<Session, 'caseId' | 'observer' | 'subjectIds' | 'startedAt' | 'variables'> &
      Partial<Session>,
    minutes: number,
  ): Session => {
    const created: Session = {
      ...entity(`sessio-${name}`, patch.startedAt),
      protocol: structuredClone(protocol),
      origin: 'live',
      phaseId: null,
      endedAt: patch.startedAt + minutes * MIN,
      effectiveMs: minutes * MIN,
      pauses: [],
      status: 'reviewed',
      simultaneousId: null,
      notes: '',
      ...patch,
    };
    content.sessions.push(created);
    return created;
  };

  // ---------- Cas 1: un alumne, línia de base i intervenció ----------

  const classroom = template('disruptives');
  const [pupil, yard] = EXAMPLE_CASES;
  const code = (abbr: string) => `${classroom.id}:${abbr}`;
  const activity = classroom.variables[0]?.id ?? '';
  const intensity = classroom.modifiers[0]?.id ?? '';

  content.cases.push({
    ...entity('alumne'),
    name: 'Exemple: alumne de 4t',
    unit: 'student',
    objective:
      'Reduir les interrupcions durant el treball individual i que demani ajuda alçant la mà.',
    protocolId: classroom.id,
    notes: 'Dades inventades per conèixer l’app.',
  });
  content.subjects.push({
    ...entity('a01'),
    caseId: pupil,
    code: 'A01',
    course: '4t de primària',
    group: 'B',
    role: 'focal',
    notes: '',
  });
  const start = (n: number) => todayLocal(new Date(workday(n, 12)));
  content.phases.push(
    {
      ...entity('fase-a'),
      caseId: pupil,
      label: 'A',
      name: 'Línia de base',
      start: start(16),
      end: start(9),
      intervention: '',
    },
    {
      ...entity('fase-b'),
      caseId: pupil,
      label: 'B',
      name: 'Targeta de torn',
      start: start(8),
      end: null,
      intervention:
        'Targeta visual per demanar el torn, tasca partida en blocs de deu minuts i elogi específic quan espera.',
    },
  );

  const plan = [
    { day: 16, hour: 9, activity: 'Explicació' },
    { day: 14, hour: 11, activity: 'Treball individual' },
    { day: 12, hour: 9, activity: 'Treball en grup' },
    { day: 10, hour: 11, activity: 'Treball individual' },
    { day: 8, hour: 11, activity: 'Treball individual' },
    { day: 5, hour: 9, activity: 'Explicació' },
    { day: 3, hour: 11, activity: 'Treball en grup' },
    { day: 1, hour: 11, activity: 'Treball individual' },
  ];
  const before: Record<string, Weights<string>> = {
    AP: [
      ['a1', 6],
      ['a2', 4],
      ['a3', 2],
      ['a0', 2],
    ],
    PT: [
      ['a4', 6],
      ['a0', 2],
      ['a8', 2],
      ['a6', 1],
    ],
    INT: [
      ['a4', 4],
      ['a6', 3],
    ],
    SOR: [
      ['a8', 4],
      ['a2', 3],
      ['a10', 2],
    ],
  };
  const after: Record<string, Weights<string>> = {
    AP: [
      ['c2', 5],
      ['c3', 3],
      ['c0', 2],
      ['c8', 1],
    ],
    PT: [
      ['c0', 8],
      ['c1', 4],
      ['c7', 2],
    ],
    INT: [
      ['c0', 4],
      ['c1', 3],
      ['c9', 1],
    ],
    SOR: [
      ['c1', 3],
      ['c7', 3],
      ['c9', 3],
    ],
  };

  plan.forEach((p, n) => {
    const next = random(`${PREFIX}${String(n)}`);
    const treated = n >= 4;
    const minutes = 20;
    const double = n === 3;
    const s = session(
      String(n + 1),
      classroom,
      {
        caseId: pupil,
        phaseId: PREFIX + (treated ? 'fase-b' : 'fase-a'),
        observer: 'Orientació',
        subjectIds: [`${PREFIX}a01`],
        startedAt: workday(p.day, p.hour, (n * 7) % 20),
        variables: { [activity]: p.activity },
        ...(double && { simultaneousId: `${PREFIX}simultanies` }),
      },
      minutes,
    );
    const own: BehaviorEvent[] = [];
    const add = (abbr: string, at: number, end: number | null = null) => {
      if (at >= s.effectiveMs) return;
      const linked = before[abbr] && after[abbr];
      own.push({
        ...entity(`${String(n + 1)}-${String(own.length)}`, s.startedAt),
        sessionId: s.id,
        subjectId: `${PREFIX}a01`,
        codeId: code(abbr),
        startMs: Math.round(at),
        endMs: end === null ? null : Math.round(Math.min(end, s.effectiveMs)),
        at: s.startedAt + Math.round(at),
        modifiers: abbr === 'DM' ? { [intensity]: String(1 + Math.floor(next() * 3)) } : {},
        variables: {},
        antecedentId: linked
          ? `${classroom.id}:${choose(next, before[abbr] as Weights<string>)}`
          : null,
        consequenceId: linked
          ? `${classroom.id}:${choose(next, after[abbr] as Weights<string>)}`
          : null,
        comment: '',
      });
    };
    for (let at = 3000 + next() * 8000; at < s.effectiveMs;) {
      const work = (treated ? 75_000 + n * 5000 : 38_000) * (0.5 + next());
      add('TT', at, at + work);
      at += work + 1500 + next() * 3000;
      const first = choose(
        next,
        treated
          ? [
              ['DT', 5],
              ['AP', 2],
              ['SOR', 2],
              ['INT', 1],
            ]
          : [
              ['AP', 5],
              ['SOR', 3],
              ['INT', 2],
              ['DT', 1],
            ],
      );
      add(first, at);
      at += 3000 + next() * 6000;
      if (first === 'DT') continue;
      // Aixecar-se i interrompre solen anar seguits de parlar sense torn.
      if (next() < (first === 'SOR' ? 0.3 : 0.75)) {
        add('PT', at);
        at += 2500 + next() * 6000;
      }
      if (next() < (treated ? 0.12 : 0.35)) {
        add(
          choose(next, [
            ['PT', 3],
            ['SOR', 2],
            ['NSI', 2],
          ]),
          at,
        );
        at += 3000 + next() * 5000;
      }
      if (!treated && next() < 0.05) add('DM', at);
      at += next() * 4000;
    }
    content.events.push(...own);

    if (!double) return;
    // Una segona persona observa la mateixa estona, amb petites diferències.
    const t = session(
      '4-tutoria',
      classroom,
      {
        caseId: pupil,
        phaseId: s.phaseId,
        observer: 'Tutoria',
        subjectIds: s.subjectIds,
        startedAt: s.startedAt + 1000,
        variables: s.variables,
        simultaneousId: s.simultaneousId,
      },
      minutes,
    );
    for (const e of own) {
      if (next() < (e.codeId === code('SOR') ? 0.45 : 0.05)) continue;
      const shift = Math.round((next() - 0.5) * 2600);
      const startMs = Math.max(0, e.startMs + shift);
      content.events.push({
        ...e,
        id: `${e.id}-b`,
        sessionId: t.id,
        startMs,
        endMs: e.endMs === null ? null : Math.max(startMs, e.endMs + shift),
        at: t.startedAt + startMs,
      });
    }
  });

  // ---------- Cas 2: un grup al pati, per escombrat ----------

  const playground = template('pati');
  const cooperative: [string, number][] = [
    ['A01', 0.5],
    ['A02', 0.65],
    ['A03', 0.4],
    ['A04', 0.15],
    ['A05', 0.55],
  ];
  content.cases.push({
    ...entity('pati'),
    name: 'Exemple: pati de cicle mitjà',
    unit: 'group',
    objective: 'Saber qui queda sol a l’hora del pati i en quins moments.',
    protocolId: playground.id,
    notes: 'Dades inventades per conèixer l’app.',
  });
  const group = cooperative.map(([name], i): Subject => ({
    ...entity(`pati-${name}`, now + i),
    caseId: yard,
    code: name,
    course: '',
    group: '',
    role: 'group',
    notes: '',
  }));
  content.subjects.push(...group);
  [11, 6, 2].forEach((day, n) => {
    const next = random(`${PREFIX}pati-${String(n)}`);
    const s = session(
      `pati-${String(n + 1)}`,
      playground,
      {
        caseId: yard,
        observer: 'Vetllador',
        subjectIds: group.map((g) => g.id),
        startedAt: workday(day, 10, 30),
        variables: {},
      },
      20,
    );
    for (let index = 0; index < 20; index++)
      cooperative.forEach(([name, share], i) => {
        const abbr =
          next() < share * (0.7 + index / 30)
            ? choose(next, [
                ['COO', 3],
                ['ASS', 2],
              ])
            : choose(
                next,
                name === 'A04'
                  ? [
                      ['SOL', 5],
                      ['OBS', 4],
                      ['EXC', 1],
                    ]
                  : [
                      ['PAR', 4],
                      ['OBS', 2],
                      ['CON', 1],
                      ['SOL', 1],
                    ],
              );
        content.intervals.push({
          ...entity(`pati-${String(n)}-${String(index)}-${name}`, s.startedAt),
          sessionId: s.id,
          subjectId: group[i]?.id ?? null,
          index,
          codeIds: [`${playground.id}:${abbr}`],
          counts: {},
          discarded: false,
        });
      });
  });
  return content;
}
