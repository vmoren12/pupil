import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDexieStore, toDataError } from '../../src/data/dexieStore';
import { openSchema } from '../../src/data/dexieSchema';
import { DataError, type DataStore } from '../../src/data/store';
import { createCase, createPhase, createSubject } from '../../src/domain/case';
import { newEntity } from '../../src/domain/id';
import { createCode, createProtocol } from '../../src/domain/protocol';
import { createEvent, type Change } from '../../src/domain/session';
import type { BehaviorEvent, Protocol, Session } from '../../src/domain/types';

const DAY = 86_400_000;
let clock: number;
let name: string;
let store: DataStore;
let count = 0;

beforeEach(() => {
  clock = 1_800_000_000_000;
  name = `prova-${String(++count)}`;
  store = createDexieStore(name, () => clock);
});

const session = (caseId: string, protocol: Protocol): Session => ({
  ...newEntity(),
  caseId,
  phaseId: null,
  protocol,
  origin: 'live',
  observer: '',
  subjectIds: [],
  variables: {},
  startedAt: clock,
  endedAt: null,
  effectiveMs: 0,
  pauses: [],
  status: 'running',
  simultaneousId: null,
  notes: '',
});

/** Escriu directament a la base, com ho farà el registre de sessions de la fase 2. */
async function insert(table: string, row: object) {
  const db = openSchema(name);
  await db.table(table).add(row);
  db.close();
}
async function countRows(table: string) {
  const db = openSchema(name);
  const n = await db.table(table).count();
  db.close();
  return n;
}

describe('repositoris', () => {
  it('recupera íntegrament un cas i un protocol en tornar a obrir la base', async () => {
    const protocol = createProtocol('Disrupció', 'mixed');
    protocol.codes.push(createCode('Parlar sense torn', [], 'mixed'));
    await store.protocols.save(protocol);
    const entity = createCase('Cas 01', 'student', protocol.id);
    const subject = createSubject(entity.id, 'A01', 'focal');
    await store.createCase(entity, [subject]);

    const reopened = createDexieStore(name);
    expect(await reopened.protocols.get(protocol.id)).toEqual({ ...protocol, updatedAt: clock });
    expect(await reopened.cases.get(entity.id)).toEqual(entity);
    expect(await reopened.subjects.listByCase(entity.id)).toEqual([subject]);
  });

  it('crear un cas és tot o res', async () => {
    const entity = createCase('Cas 01', 'student', null);
    const subject = createSubject(entity.id, 'A01', 'focal');
    await expect(store.createCase(entity, [subject, subject])).rejects.toBeInstanceOf(DataError);
    expect(await store.cases.list()).toEqual([]);
  });

  it('actualitza updatedAt i conserva createdAt', async () => {
    const entity = createCase('Cas 01', 'group', null);
    await store.cases.save(entity);
    clock += 1000;
    const saved = await store.cases.save({ ...entity, name: 'Cas 02' });
    expect(saved).toMatchObject({ name: 'Cas 02', createdAt: entity.createdAt, updatedAt: clock });
  });

  it('un desament endarrerit no ressuscita una entitat esborrada', async () => {
    const entity = createCase('Cas 01', 'group', null);
    await store.cases.save(entity);
    await store.cases.trash(entity.id);
    await store.cases.save({ ...entity, name: 'Canvi tardà' });
    expect(await store.cases.get(entity.id)).toBeNull();
    await store.cases.restore(entity.id);
    expect((await store.cases.get(entity.id))?.name).toBe('Canvi tardà');
  });

  it('avisa els observadors de cada canvi', async () => {
    const seen: number[] = [];
    const stop = store.observe(store.cases.list, (rows) => seen.push(rows.length), vi.fn());
    await vi.waitFor(() => {
      expect(seen).toEqual([0]);
    });
    await store.cases.save(createCase('Cas 01', 'group', null));
    await vi.waitFor(() => {
      expect(seen.at(-1)).toBe(1);
    });
    stop();
  });
});

describe('sessions', () => {
  it('la sessió observada es refresca en afegir, corregir i esborrar esdeveniments', async () => {
    const entity = createCase('Cas 01', 'student', null);
    const s = session(entity.id, createProtocol('P', 'mixed'));
    await store.sessions.start(s, { entity, subjects: [] });
    const one: string[] = [];
    const all: string[] = [];
    const shape = (events: BehaviorEvent[]) => events.map((e) => e.startMs).join();
    const stops = [
      store.observe(
        () => store.sessions.load(s.id),
        (b) => one.push(shape(b?.events ?? [])),
        vi.fn(),
      ),
      store.observe(
        () => store.sessions.loadByCase(entity.id),
        (list) => all.push(shape(list[0]?.events ?? [])),
        vi.fn(),
      ),
    ];
    const shows = (text: string) =>
      vi.waitFor(() => {
        expect([one.at(-1), all.at(-1)]).toEqual([text, text]);
      });
    const write = (change: Change) => store.sessions.apply(s.id, [change], true);
    const before = createEvent(s, { startMs: 1000 });
    const after = { ...before, startMs: 2000 };
    await shows('');
    await write({ kind: 'event', before: null, after: before });
    await shows('1000');
    await write({ kind: 'event', before, after });
    await shows('2000');
    await write({ kind: 'event', before: after, after: null });
    await shows('');
    stops.forEach((stop) => {
      stop();
    });
  });
});

describe('versions dels protocols', () => {
  it('només puja quan la versió actual ja s’ha fet servir, i no toca la còpia de la sessió', async () => {
    const protocol = createProtocol('Original', 'mixed');
    await store.protocols.save(protocol);
    expect((await store.protocols.save({ ...protocol, name: 'Editat' })).version).toBe(1);

    const used = await store.protocols.get(protocol.id);
    if (!used) throw new Error('falta el protocol');
    const s = session('cas', used);
    await insert('sessions', s);

    // L'esborrany de la pantalla encara diu versió 1: qui mana és la base de dades.
    expect((await store.protocols.save({ ...protocol, name: 'Nou' })).version).toBe(2);
    expect((await store.protocols.save({ ...protocol, name: 'Nou 2' })).version).toBe(2);

    const db = openSchema(name);
    const kept = (await db.table('sessions').get(s.id)) as Session;
    db.close();
    expect(kept.protocol).toMatchObject({ name: 'Editat', version: 1 });
  });
});

describe('paperera', () => {
  it('llista, recupera i esborra definitivament amb tot el que en depèn', async () => {
    const protocol = createProtocol('P', 'mixed');
    const keep = createCase('Es queda', 'student', protocol.id);
    const gone = createCase('Marxa', 'student', protocol.id);
    await store.protocols.save(protocol);
    await store.createCase(keep, [createSubject(keep.id, 'A01', 'focal')]);
    await store.createCase(gone, [createSubject(gone.id, 'A02', 'focal')]);
    await store.phases.save(createPhase(gone.id, 'A', 'Línia de base'));
    const s = session(gone.id, protocol);
    await insert('sessions', s);
    await insert('events', { ...newEntity(), sessionId: s.id, startMs: 0 });
    await insert('intervals', { ...newEntity(), sessionId: s.id, index: 0 });
    await insert('comments', { ...newEntity(), sessionId: s.id });

    await store.cases.trash(gone.id);
    expect(await store.trash.list()).toMatchObject([{ kind: 'case', name: 'Marxa' }]);
    await store.trash.purge({ kind: 'case', id: gone.id });

    expect(await store.trash.list()).toEqual([]);
    expect((await store.subjects.list()).map((x) => x.code)).toEqual(['A01']);
    expect(await store.phases.list()).toEqual([]);
    for (const table of ['sessions', 'events', 'intervals', 'comments'])
      expect(await countRows(table), table).toBe(0);
    expect((await store.cases.list()).map((c) => c.name)).toEqual(['Es queda']);
  });

  it('esborrar definitivament un protocol deixa els casos sense protocol', async () => {
    const protocol = createProtocol('P', 'mixed');
    const entity = createCase('Cas', 'group', protocol.id);
    await store.protocols.save(protocol);
    await store.cases.save(entity);
    await store.protocols.trash(protocol.id);
    expect((await store.cases.get(entity.id))?.protocolId).toBe(protocol.id);
    await store.trash.purge({ kind: 'protocol', id: protocol.id });
    expect((await store.cases.get(entity.id))?.protocolId).toBeNull();
  });

  it('buida només el que fa 30 dies o més que hi és', async () => {
    const old = createCase('Vell', 'group', null);
    const recent = createCase('Recent', 'group', null);
    await store.cases.save(old);
    await store.cases.save(recent);
    await store.cases.trash(old.id);
    clock += DAY;
    await store.cases.trash(recent.id);
    clock += 29 * DAY - 1;
    expect(await store.trash.purgeExpired()).toBe(0);
    clock += 1;
    expect(await store.trash.purgeExpired()).toBe(1);
    expect((await store.trash.list()).map((i) => i.name)).toEqual(['Recent']);
  });

  it('wipe ho esborra tot', async () => {
    await store.cases.save(createCase('Cas', 'group', null));
    await store.protocols.save(createProtocol('P', 'mixed'));
    await store.wipe();
    expect(await store.cases.list()).toEqual([]);
    expect(await store.protocols.list()).toEqual([]);
  });
});

describe('errors', () => {
  it('els tradueix a una causa que la interfície sap explicar', () => {
    const named = (n: string, inner?: unknown) =>
      Object.assign(new Error(n), { name: n, ...(inner ? { inner } : {}) });
    expect(toDataError(named('AbortError', named('QuotaExceededError'))).kind).toBe('quota');
    expect(toDataError(named('VersionError')).kind).toBe('newerVersion');
    expect(toDataError(named('DatabaseClosedError')).kind).toBe('unavailable');
    expect(toDataError(new Error('x')).kind).toBe('unknown');
    expect(toDataError(undefined).kind).toBe('unknown');
  });
});
