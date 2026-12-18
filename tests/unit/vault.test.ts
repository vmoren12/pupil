import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { createBackup, readBackup } from '../../src/data/backup';
import { openSchema } from '../../src/data/dexieSchema';
import { createDexieStore } from '../../src/data/dexieStore';
import { exampleData } from '../../src/domain/example';
import { createCase } from '../../src/domain/case';

const NOW = 1_800_000_000_000;
const PASSWORD = 'una contrasenya llarga';
let count = 0;

async function filled() {
  const name = `bloqueig-${String(++count)}`;
  const store = createDexieStore(name, () => NOW);
  await store.open();
  await store.backup.write({ ...exampleData(NOW) }, 'merge');
  return { name, store };
}

/** El que hi ha de debò a la base de dades, sense passar per l'app. */
async function raw(name: string) {
  const db = openSchema(name);
  const tables = await Promise.all(
    db.tables.filter((t) => t.name !== 'meta').map(async (t) => [t.name, await t.toArray()]),
  );
  db.close();
  return Object.fromEntries(tables) as Record<string, Record<string, unknown>[]>;
}

const decode = (rows: unknown) =>
  JSON.stringify(rows, (_, v: unknown) =>
    v instanceof Uint8Array ? new TextDecoder().decode(v) : v,
  );

describe('contrasenya i xifratge', () => {
  it('ho xifra tot, i només queden a la vista els camps per buscar', async () => {
    const { name, store } = await filled();
    const before = await store.backup.read();
    await store.lock.enable(PASSWORD);
    const stored = await raw(name);
    for (const [table, rows] of Object.entries(stored)) {
      expect(rows).toHaveLength(before[table]?.length ?? 0);
      for (const row of rows) expect(row.sealed, table).toBeInstanceOf(Uint8Array);
    }
    const visible = new Set(Object.values(stored).flatMap((rows) => rows.flatMap(Object.keys)));
    expect([...visible].sort()).toEqual(
      [
        ...['caseId', 'id', 'index', 'protocol', 'protocolId'],
        ...['sealed', 'sessionId', 'startMs', 'startedAt'],
      ].sort(),
    );
    const text = decode(stored);
    for (const c of before.cases as unknown as { name: string }[])
      expect(text).not.toContain(c.name);
    // L'app hi veu exactament el mateix que abans.
    expect(await store.backup.read()).toEqual(before);
  });

  it('en tornar a obrir cal la contrasenya, i les consultes funcionen igual', async () => {
    const { name, store } = await filled();
    const [first] = await store.cases.list();
    const expected = await store.sessions.loadByCase(first?.id ?? '');
    await store.lock.enable(PASSWORD);

    const again = createDexieStore(name, () => NOW);
    await again.open();
    expect(again.lock.isLocked()).toBe(true);
    await expect(again.cases.list()).rejects.toThrow();
    expect(await again.lock.unlock('una altra')).toBe(false);
    expect(again.lock.isLocked()).toBe(true);
    expect(await again.lock.unlock(PASSWORD)).toBe(true);
    expect(await again.sessions.loadByCase(first?.id ?? '')).toEqual(expected);

    await again.cases.save(createCase('Cas secret', 'group', null));
    expect(decode(await raw(name))).not.toContain('Cas secret');
    // Esborrar un protocol modifica els casos que el fan servir, amb un cursor.
    const [protocol] = await again.protocols.list();
    if (protocol) await again.trash.purge({ kind: 'protocol', id: protocol.id });
    await again.trash.purge({ kind: 'case', id: first?.id ?? '' });
    expect((await again.cases.list()).map((c) => c.id)).not.toContain(first?.id);
    for (const rows of Object.values(await raw(name)))
      for (const row of rows) expect(row.sealed).toBeInstanceOf(Uint8Array);
  });

  it('es pot canviar i treure la contrasenya sense perdre res', async () => {
    const { name, store } = await filled();
    const before = await store.backup.read();
    await store.lock.enable(PASSWORD);
    await store.lock.enable('la segona');
    expect(await store.lock.verify(PASSWORD)).toBe(false);
    expect(await store.lock.verify('la segona')).toBe(true);
    await store.lock.disable();
    expect(await store.lock.isEnabled()).toBe(false);
    expect(await raw(name)).toEqual(before);
  });

  it('si xifrar falla a mig fer, tot queda com estava', async () => {
    const { name, store } = await filled();
    const before = await store.backup.read();
    const { getRandomValues } = crypto;
    let calls = 0;
    const spy = vi.spyOn(crypto, 'getRandomValues').mockImplementation((a) => {
      if (++calls > 20) throw new Error('interromput');
      return getRandomValues.call(crypto, a);
    });
    await expect(store.lock.enable(PASSWORD)).rejects.toThrow();
    spy.mockRestore();
    expect(await store.lock.isEnabled()).toBe(false);
    expect(await raw(name)).toEqual(before);
    expect(await store.backup.read()).toEqual(before);
  });

  it('les còpies són llegibles en un altre dispositiu i no porten la clau', async () => {
    const { store } = await filled();
    await store.lock.enable(PASSWORD);
    const before = await store.backup.read();
    expect(before).not.toHaveProperty('meta');
    const copy = await readBackup(await createBackup(store, ''), '', store.backup.version);
    const other = createDexieStore(`bloqueig-${String(++count)}`, () => NOW);
    await other.backup.write(copy.data, 'replace');
    expect(await other.backup.read()).toEqual(before);
  });

  it('una fila moguda de lloc no s’obre', async () => {
    const { name, store } = await filled();
    await store.lock.enable(PASSWORD);
    const db = openSchema(name);
    const [a, b] = (await db.table('cases').toArray()) as { id: string; sealed: Uint8Array }[];
    if (!a || !b) throw new Error('Calen dos casos');
    await db.table('cases').put({ ...a, sealed: b.sealed });
    db.close();
    await expect(store.cases.list()).rejects.toThrow();
  });

  it('esborrar-ho tot també treu la contrasenya', async () => {
    const { name, store } = await filled();
    await store.lock.enable(PASSWORD);
    const again = createDexieStore(name, () => NOW);
    await again.open();
    await again.wipe();
    expect(again.lock.isLocked()).toBe(false);
    expect(await again.cases.list()).toEqual([]);
    await again.cases.save(createCase('Nou', 'group', null));
    expect((await again.cases.list()).map((c) => c.name)).toEqual(['Nou']);
  });

  it('el diari de canvis pendents també va xifrat', async () => {
    const { store } = await filled();
    const text = JSON.stringify({ name: 'Cas secret' });
    expect(store.lock.seal(text)).toBe(text);
    await store.lock.enable(PASSWORD);
    const sealed = store.lock.seal(text);
    expect(sealed).not.toContain('secret');
    expect(store.lock.unseal(sealed)).toBe(text);
  });
});
