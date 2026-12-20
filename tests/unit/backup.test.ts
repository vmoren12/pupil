import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createBackup, readBackup } from '../../src/data/backup';
import { intoCase } from '../../src/data/combine';
import { createDexieStore } from '../../src/data/dexieStore';
import type { DataStore } from '../../src/data/store';
import { createCase, createSubject } from '../../src/domain/case';
import { EXAMPLE_CASES, exampleData } from '../../src/domain/example';
import { createEvent, createSession } from '../../src/domain/session';
import { TEMPLATES } from '../../src/domain/templates';

let count = 0;
let store: DataStore;
const open = (now = () => Date.now()) => createDexieStore(`copia-${String(++count)}`, now);

/** Omple la base amb un cas, un alumne i una sessió amb un esdeveniment i una correcció. */
async function seed(target: DataStore) {
  const [protocol] = TEMPLATES;
  if (!protocol) throw new Error('falta la plantilla');
  const entity = createCase('Cas 01', 'student', protocol.id);
  const subject = createSubject(entity.id, 'A01', 'focal');
  const session = createSession(
    protocol,
    { caseId: entity.id, phaseId: null, observer: '', subjectIds: [subject.id], variables: {} },
    1_800_000_000_000,
  );
  await target.sessions.start(session, { entity, subjects: [subject] });
  const after = createEvent(session, { startMs: 1000, codeId: protocol.codes[0]?.id ?? null });
  await target.sessions.apply(session.id, [{ kind: 'event', before: null, after }], true);
  return { entity, session };
}

beforeEach(() => {
  store = open();
});

describe('còpies de seguretat', () => {
  it('recupera íntegrament totes les taules en un altre dispositiu', async () => {
    await seed(store);
    const { data, cases, sessions } = await readBackup(await createBackup(store, ''), '', 2);
    expect([cases, sessions]).toEqual([1, 1]);
    const other = open();
    await other.backup.write(data, 'replace');
    expect(await other.backup.read()).toEqual(await store.backup.read());
  });

  it('xifrada, no deixa veure res i demana la contrasenya correcta', async () => {
    await seed(store);
    const text = await createBackup(store, 'una clau llarga');
    expect(text).not.toContain('Cas 01');
    await expect(readBackup(text, '', 2)).rejects.toMatchObject({ problem: 'needsPassword' });
    await expect(readBackup(text, 'una altra', 2)).rejects.toMatchObject({
      problem: 'wrongPassword',
    });
    expect((await readBackup(text, 'una clau llarga', 2)).cases).toBe(1);
  });

  it('rebutja fitxers que no són una còpia o són d’una versió més nova', async () => {
    const problem = (text: string) =>
      readBackup(text, '', 2).then(
        () => 'cap',
        (e: unknown) => (e as { problem: string }).problem,
      );
    const copy = (value: object) => JSON.stringify({ format: 'pupil-copia', ...value });
    expect(await problem('això no és JSON')).toBe('invalid');
    expect(await problem('{"casos":[]}')).toBe('invalid');
    expect(await problem(copy({ version: 1 }))).toBe('invalid');
    expect(await problem(copy({ version: 1, data: { cases: [{ nom: 'x' }] } }))).toBe('invalid');
    expect(await problem(copy({ version: 99, data: {} }))).toBe('newer');
    // Les còpies de quan l'app es deia Observia es reconeixen.
    const old = JSON.stringify({ format: 'observia-copia', version: 99, data: {} });
    expect(await problem(old)).toBe('newer');
  });

  it('fusionar conserva la versió més recent de cada element', async () => {
    let clock = 1_000;
    const here = open(() => clock);
    const { entity } = await seed(here);
    const copy = await here.backup.read();
    clock = 9_000_000_000_000;
    await here.cases.save({ ...entity, name: 'Canvi posterior' });
    await here.cases.save(createCase('Només aquí', 'group', null));
    await here.backup.write(copy, 'merge');
    expect((await here.cases.list()).map((c) => c.name).sort()).toEqual([
      'Canvi posterior',
      'Només aquí',
    ]);
    await here.backup.write(copy, 'replace');
    expect((await here.cases.list()).map((c) => c.name)).toEqual(['Cas 01']);
  });
});

describe('correccions', () => {
  it('deixen constància a l’historial i el registre en directe no', async () => {
    const { session } = await seed(store);
    const after = createEvent(session, { startMs: 5000 });
    await store.sessions.apply(session.id, [{ kind: 'event', before: null, after }], false);
    expect((await store.sessions.load(session.id))?.events).toHaveLength(2);
    expect(await store.sessions.history(session.id)).toHaveLength(1);
  });
});

describe('un sol cas', () => {
  it('porta tot el que cal i res dels altres, i es fusiona en recuperar-lo', async () => {
    const source = createDexieStore('cas-origen');
    await source.backup.write({ ...exampleData(1_800_000_000_000) }, 'merge');
    const [id] = EXAMPLE_CASES;
    const { data, cases, sessions } = await readBackup(
      await createBackup(source, '', id),
      '',
      source.backup.version,
    );
    const expected = await source.sessions.loadByCase(id);
    expect([cases, sessions]).toEqual([1, expected.length]);

    const target = createDexieStore('cas-desti');
    await target.cases.save(createCase('Ja hi era', 'group', null));
    await target.backup.write(data, 'merge');
    expect(await target.sessions.loadByCase(id)).toEqual(expected);
    expect((await target.cases.list()).map((c) => c.name)).toContain('Ja hi era');
    expect((await target.sessions.list()).every((s) => s.caseId === id)).toBe(true);
  });
});

describe('ajuntar observacions de dos dispositius', () => {
  it('exporta només les sessions triades, amb el cas i els alumnes', async () => {
    const source = open();
    const first = await seed(source);
    const [protocol] = TEMPLATES;
    if (!protocol) throw new Error('falta la plantilla');
    const other = createSession(
      protocol,
      { caseId: first.entity.id, phaseId: null, observer: '', subjectIds: [], variables: {} },
      1_800_000_100_000,
    );
    await source.sessions.start(other, null);
    const { data } = await readBackup(
      await createBackup(source, '', first.entity.id, [other.id]),
      '',
      source.backup.version,
    );
    expect(data.sessions?.map((s) => s.id)).toEqual([other.id]);
    expect(data.cases?.map((c) => c.id)).toEqual([first.entity.id]);
    expect(data.subjects).toHaveLength(1);
    expect(data.events).toHaveLength(0);
  });

  it('afegeix les sessions a un cas fet a part i hi reconeix els alumnes pel codi', async () => {
    // Dispositiu A: el cas «Cas 01», amb l'alumne A01 i una sessió amb un registre.
    const a = open();
    const fromA = await seed(a);
    const [subjectA] = await a.subjects.listByCase(fromA.entity.id);
    const tagged = createEvent(fromA.session, {
      startMs: 2000,
      codeId: TEMPLATES[0]?.codes[0]?.id ?? null,
      subjectId: subjectA?.id ?? null,
    });
    await a.sessions.apply(
      fromA.session.id,
      [{ kind: 'event', before: null, after: tagged }],
      true,
    );
    // Dispositiu B: un cas fet pel seu compte, amb A01 escrit en minúscula i un altre alumne.
    const b = open();
    const own = createCase('Cas 01', 'student', null);
    const a01 = createSubject(own.id, 'a01', 'focal');
    await b.cases.save(own);
    await b.subjects.save(a01);
    await b.subjects.save(createSubject(own.id, 'B02', 'comparison'));

    const { data } = await readBackup(
      await createBackup(a, '', fromA.entity.id),
      '',
      a.backup.version,
    );
    await b.backup.write(
      intoCase(data, fromA.entity.id, {
        caseId: own.id,
        subjects: await b.subjects.listByCase(own.id),
        phases: await b.phases.listByCase(own.id),
      }),
      'merge',
    );

    expect((await b.cases.list()).map((c) => c.id)).toEqual([own.id]);
    const [bundle] = await b.sessions.loadByCase(own.id);
    expect(bundle?.session.subjectIds).toEqual([a01.id]);
    expect(bundle?.events.map((e) => e.subjectId).filter(Boolean)).toEqual([a01.id]);
    expect(await b.subjects.listByCase(own.id)).toHaveLength(2);
  });
});
