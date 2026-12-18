import type { Entity } from '../domain/types';
import type { DataStore, Repository, TrashKind } from './store';

/**
 * Diari de canvis pendents. Quan la pàgina es tanca, el navegador pot interrompre una escriptura
 * a IndexedDB; localStorage, en canvi, escriu de manera síncrona. En tancar s'hi deixa una còpia
 * del que falta desar i, en tornar a obrir l'app, es recupera.
 */
const PREFIX = 'pupil-pendent:';

interface Entry {
  kind: TrashKind;
  at: number;
  entity: Entity;
}

export function repositoryFor(store: DataStore, kind: TrashKind): Repository<Entity> {
  return {
    case: store.cases,
    protocol: store.protocols,
    subject: store.subjects,
    phase: store.phases,
    session: store.sessions,
  }[kind] as unknown as Repository<Entity>;
}

export function writeJournal(
  store: DataStore,
  kind: TrashKind,
  entity: Entity,
  at = Date.now(),
): void {
  try {
    const entry: Entry = { kind, at, entity };
    localStorage.setItem(PREFIX + entity.id, store.lock.seal(JSON.stringify(entry)));
  } catch (e) {
    // Sense espai: encara queda l'escriptura normal a IndexedDB, que s'intenta igualment.
    console.error(e);
  }
}

export function clearJournal(id: string): void {
  localStorage.removeItem(PREFIX + id);
}

const pendingKeys = () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));

export function wipeJournal(): void {
  for (const key of pendingKeys()) localStorage.removeItem(key);
}

/** Desa el que va quedar pendent, si no hi ha res de més nou, i diu quantes entitats eren. */
export async function replayJournal(store: DataStore): Promise<number> {
  let recovered = 0;
  for (const key of pendingKeys()) {
    let entry: Entry | null = null;
    try {
      entry = JSON.parse(store.lock.unseal(localStorage.getItem(key) ?? 'null')) as Entry | null;
    } catch (e) {
      console.error(e);
    }
    if (entry) {
      const repository = repositoryFor(store, entry.kind);
      const current = await repository.get(entry.entity.id);
      if (current && current.updatedAt < entry.at) {
        await repository.save(entry.entity);
        recovered++;
      }
    }
    // Només s'esborra quan ja és desat: si `save` falla, es tornarà a provar el proper cop.
    localStorage.removeItem(key);
  }
  return recovered;
}
