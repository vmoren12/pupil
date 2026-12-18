import 'fake-indexeddb/auto';
import { beforeEach, expect, it, vi } from 'vitest';
import { createDexieStore } from '../../src/data/dexieStore';
import { replayJournal, wipeJournal, writeJournal } from '../../src/data/journal';
import { createCase } from '../../src/domain/case';

/** localStorage mínim: les claus són propietats pròpies, com al navegador. */
class FakeStorage {
  getItem(k: string) {
    return (this as unknown as Record<string, string | undefined>)[k] ?? null;
  }
  setItem(k: string, v: string) {
    Object.assign(this, { [k]: v });
  }
  removeItem(k: string) {
    Reflect.deleteProperty(this, k);
  }
}

let count = 0;
const NOW = 1_800_000_000_000;
const setup = async () => {
  const store = createDexieStore(`diari-${String(++count)}`, () => NOW);
  const entity = createCase('Cas 01', 'group', null);
  await store.cases.save(entity);
  return { store, entity };
};

beforeEach(() => {
  vi.stubGlobal('localStorage', new FakeStorage());
});

it('recupera un canvi que no es va arribar a desar, una sola vegada', async () => {
  const { store, entity } = await setup();
  writeJournal(store, 'case', { ...entity, objective: 'Pendent' } as typeof entity, NOW + 1);
  expect(await replayJournal(store)).toBe(1);
  expect((await store.cases.get(entity.id))?.objective).toBe('Pendent');
  expect(await replayJournal(store)).toBe(0);
});

it('no trepitja una versió més nova ni recrea el que s’ha esborrat', async () => {
  const { store, entity } = await setup();
  writeJournal(store, 'case', { ...entity, objective: 'Vell' } as typeof entity, NOW - 1);
  writeJournal(store, 'case', createCase('Ja no existeix', 'group', null), NOW + 1);
  expect(await replayJournal(store)).toBe(0);
  expect((await store.cases.list()).map((c) => [c.name, c.objective])).toEqual([['Cas 01', '']]);
});

it('si desar falla, el diari es conserva', async () => {
  const { store, entity } = await setup();
  writeJournal(store, 'case', { ...entity, objective: 'Pendent' } as typeof entity, NOW + 1);
  const broken = {
    ...store,
    cases: { ...store.cases, save: () => Promise.reject(new Error('ple')) },
  };
  await expect(replayJournal(broken)).rejects.toThrow('ple');
  expect(await replayJournal(store)).toBe(1);
});

it('una entrada il·legible no bloqueja l’obertura i wipe ho neteja tot', async () => {
  const { store, entity } = await setup();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  localStorage.setItem('pupil-pendent:x', '{trencat');
  localStorage.setItem('pupil-preferencies', '{}');
  expect(await replayJournal(store)).toBe(0);
  writeJournal(store, 'case', entity);
  wipeJournal();
  expect(Object.keys(localStorage)).toEqual(['pupil-preferencies']);
});
