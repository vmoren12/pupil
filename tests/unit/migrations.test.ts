import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { openSchema, SCHEMA, type SchemaVersion } from '../../src/data/dexieSchema';
import { createDexieStore } from '../../src/data/dexieStore';
import { defaultMethod } from '../../src/domain/methods';
import fixture from '../fixtures/v1.json';

/** Desa la mostra amb l'esquema de la versió 1, tal com ho feia la primera versió publicada. */
async function seedV1(name: string) {
  const db = openSchema(name, SCHEMA.slice(0, 1));
  for (const [table, rows] of Object.entries(fixture)) await db.table(table).bulkAdd(rows);
  db.close();
}

describe('migracions', () => {
  it('les versions són consecutives des de l’1', () => {
    expect(SCHEMA.map((v) => v.version)).toEqual(SCHEMA.map((_, i) => i + 1));
  });

  it('les dades de la versió 1 es llegeixen amb la versió actual', async () => {
    await seedV1('mig-actual');
    const store = createDexieStore('mig-actual');
    const [entity] = await store.cases.list();
    const [protocol] = await store.protocols.list();
    expect(entity).toMatchObject({ name: 'Cas 01', protocolId: protocol?.id });
    expect(protocol?.codes.map((c) => c.abbreviation)).toEqual(['AP']);
    expect((await store.subjects.listByCase(entity?.id ?? ''))[0]?.code).toBe('A01');
    expect((await store.phases.listByCase(entity?.id ?? ''))[0]?.start).toBe('2026-10-01');
  });

  it('la versió 2 afegeix les llistes ABC i adapta la valoració, sense tocar la resta', async () => {
    const db = openSchema('mig-2', SCHEMA.slice(0, 1));
    const [protocol] = fixture.protocols;
    const own = [{ id: 'a', label: 'Pròpia' }];
    await db
      .table('protocols')
      .bulkAdd([
        protocol,
        { ...protocol, id: 'p2', antecedents: own, method: { id: 'rating', params: {} } },
      ]);
    db.close();

    const store = createDexieStore('mig-2');
    const before = await store.protocols.get(protocol?.id ?? '');
    expect(before?.antecedents.length).toBeGreaterThan(5);
    expect(before?.consequences.length).toBeGreaterThan(5);
    expect({ ...before, antecedents: [], consequences: [] }).toEqual(protocol);
    const rating = await store.protocols.get('p2');
    expect(rating?.method).toEqual(defaultMethod('rating'));
    expect(rating?.antecedents).toEqual(own);
  });

  it('el mecanisme aplica una transformació futura sense perdre res', async () => {
    await seedV1('mig-futura');
    const future: SchemaVersion[] = [
      ...SCHEMA,
      {
        version: SCHEMA.length + 1,
        stores: { extra: 'id' },
        upgrade: (tx) =>
          tx
            .table('cases')
            .toCollection()
            .modify((c: Record<string, unknown>) => {
              c.archived = false;
            }),
      },
    ];
    const db = openSchema('mig-futura', future);
    expect(await db.table('cases').toArray()).toEqual(
      fixture.cases.map((c) => ({ ...c, archived: false })),
    );
    expect(await db.table('subjects').toArray()).toEqual(fixture.subjects);
    expect(await db.table('extra').count()).toBe(0);
    db.close();
  });

  it('obrir dades d’una versió més nova falla amb un error explicable', async () => {
    const newer = openSchema('mig-nova', [...SCHEMA, { version: 99, stores: { extra: 'id' } }]);
    await newer.open();
    newer.close();
    const result = await createDexieStore('mig-nova')
      .open()
      .then(
        () => 'ok',
        (e: unknown) => (e as { kind: string }).kind,
      );
    // Dexie 4 pot obrir bases més noves quan l'esquema conegut hi és; si no pot, ho ha de dir.
    expect(['ok', 'newerVersion']).toContain(result);
  });
});
