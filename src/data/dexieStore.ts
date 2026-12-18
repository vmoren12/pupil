import Dexie, { liveQuery, type Table } from 'dexie';
import { newId } from '../domain/id';
import type { SessionBundle } from '../domain/session';
import type {
  BehaviorEvent,
  Case,
  Comment,
  Entity,
  Id,
  IntervalRecord,
  Phase,
  Protocol,
  Session,
  Subject,
} from '../domain/types';
import { openWithPassword, sealWithPassword, type SealedBox } from './crypto';
import { DATA_VERSION, openSchema } from './dexieSchema';
import {
  DataError,
  TRASH_DAYS,
  type ChildRepository,
  type DataErrorKind,
  type DataStore,
  type DeviceLock,
  type HistoryEntry,
  type Repository,
  type SessionRepository,
  type Snapshot,
  type TrashItem,
  type TrashKind,
  type TrashRef,
} from './store';
import { META, Vault } from './vault';

const DAY = 86_400_000;
const LOCK = 'lock';

export function toDataError(error: unknown): DataError {
  if (error instanceof DataError) return error;
  // Dexie embolcalla l'error original a `inner`.
  const names: string[] = [];
  for (let e = error as { name?: string; inner?: unknown } | undefined; e && names.length < 5;) {
    names.push(e.name ?? '');
    e = e.inner as typeof e;
  }
  const has = (...wanted: string[]) => names.some((n) => wanted.includes(n));
  let kind: DataErrorKind = 'unknown';
  if (has('QuotaExceededError')) kind = 'quota';
  else if (has('VersionError')) kind = 'newerVersion';
  else if (has('OpenFailedError', 'DatabaseClosedError', 'MissingAPIError', 'InvalidStateError'))
    kind = 'unavailable';
  return new DataError(kind, error);
}

/**
 * Fa la feina i tradueix els errors. No pot ser una funció `async`: amb consultes encadenades,
 * Dexie perdria el context de `liveQuery` i la pantalla no s'assabentaria dels canvis.
 */
function guard<T>(work: () => PromiseLike<T>): Promise<T> {
  return Dexie.Promise.resolve()
    .then(work)
    .catch((error: unknown) => {
      throw toDataError(error);
    }) as unknown as Promise<T>;
}

export function createDexieStore(name = 'pupil', now: () => number = Date.now): DataStore {
  const db = openSchema(name);
  const vault = new Vault();
  db.use(vault.middleware());
  const protocols = db.table<Protocol, Id>('protocols');
  const cases = db.table<Case, Id>('cases');
  const subjects = db.table<Subject, Id>('subjects');
  const phases = db.table<Phase, Id>('phases');
  const sessions = db.table<Session, Id>('sessions');
  const events = db.table<BehaviorEvent, Id>('events');
  const intervals = db.table<IntervalRecord, Id>('intervals');
  const comments = db.table<Comment, Id>('comments');
  const history = db.table<HistoryEntry, Id>('history');
  const meta = db.table<{ id: string; box: SealedBox }, string>(META);
  const dataTables = db.tables.filter((t) => t.name !== META);
  const sessionChildren = [events, intervals, comments, history] as Table[];

  const active = <T extends Entity>(rows: T[]) =>
    rows.filter((r) => r.deletedAt === null).sort((a, b) => a.createdAt - b.createdAt);

  function repository<T extends Entity>(
    table: Table<T, Id>,
    prepare: (next: T, current: T | undefined) => Promise<T> = (next) => Promise.resolve(next),
  ): Repository<T> {
    const setDeleted = (id: Id, deletedAt: number | null) =>
      guard(() =>
        db.transaction('rw', table, async () => {
          const row = await table.get(id);
          if (row) await table.put({ ...row, deletedAt, updatedAt: now() });
        }),
      );
    return {
      get: (id) =>
        guard(async () => {
          const row = await table.get(id);
          return row?.deletedAt === null ? row : null;
        }),
      list: () => guard(async () => active(await table.toArray())),
      save: (entity) =>
        guard(() =>
          db.transaction('rw', [table, sessions], async () => {
            const current = await table.get(entity.id);
            const next = await prepare(
              { ...entity, updatedAt: now(), deletedAt: current?.deletedAt ?? null },
              current,
            );
            await table.put(next);
            return next;
          }),
        ),
      trash: (id) => setDeleted(id, now()),
      restore: (id) => setDeleted(id, null),
    };
  }

  const childRepository = <T extends Entity & { caseId: Id }>(
    table: Table<T, Id>,
  ): ChildRepository<T> => ({
    ...repository(table),
    listByCase: (caseId) =>
      guard(async () => active(await table.where('caseId').equals(caseId).toArray())),
  });

  /** Una versió ja feta servir en una sessió és immutable: editar-la en crea la següent. */
  const withVersion = async (next: Protocol, current: Protocol | undefined): Promise<Protocol> => {
    if (!current) return next;
    const used = await sessions
      .where('[protocol.id+protocol.version]')
      .equals([current.id, current.version])
      .count();
    return { ...next, version: used > 0 ? current.version + 1 : current.version };
  };

  const repositories = {
    protocol: repository(protocols, withVersion),
    case: repository(cases),
    subject: childRepository(subjects),
    phase: childRepository(phases),
    session: childRepository(sessions),
  };

  async function bundle(session: Session): Promise<SessionBundle> {
    const own = <T>(table: Table<T, Id>) => table.where('sessionId').equals(session.id).toArray();
    const [e, i, c] = await Promise.all([own(events), own(intervals), own(comments)]);
    return {
      session,
      events: e.sort((a, b) => a.startMs - b.startMs),
      intervals: i.sort((a, b) => a.index - b.index),
      comments: c.sort((a, b) => a.atMs - b.atMs),
    };
  }

  const write = async <T extends { id: Id }>(
    table: Table<T, Id>,
    before: T | null,
    after: T | null,
  ) => {
    if (after) await table.put({ ...after, updatedAt: now() });
    else if (before) await table.delete(before.id);
  };

  const sessionRepository: SessionRepository = {
    ...repositories.session,
    start: (session, newCase) =>
      guard(() =>
        db.transaction('rw', [cases, subjects, sessions], async () => {
          if (newCase) {
            await cases.add(newCase.entity);
            await subjects.bulkAdd(newCase.subjects);
          }
          await sessions.add(session);
        }),
      ),
    load: (id) =>
      guard(async () => {
        const session = await repositories.session.get(id);
        return session ? bundle(session) : null;
      }),
    loadByCase: (caseId) =>
      guard(async () => Promise.all((await repositories.session.listByCase(caseId)).map(bundle))),
    apply: (sessionId, changes, log) =>
      guard(() =>
        db.transaction('rw', [events, intervals, comments, history], async () => {
          for (const c of changes) {
            if (c.kind === 'event') await write(events, c.before, c.after);
            else if (c.kind === 'interval') await write(intervals, c.before, c.after);
            else await write(comments, c.before, c.after);
          }
          if (log) await history.add({ id: newId(), sessionId, at: now(), changes });
        }),
      ),
    history: (sessionId) =>
      guard(async () =>
        (await history.where('sessionId').equals(sessionId).toArray()).sort((a, b) => b.at - a.at),
      ),
  };

  async function purgeSessions(ids: Id[]): Promise<void> {
    for (const table of sessionChildren) await table.where('sessionId').anyOf(ids).delete();
    await sessions.bulkDelete(ids);
  }

  async function purgeCase(id: Id): Promise<void> {
    await purgeSessions(await sessions.where('caseId').equals(id).primaryKeys());
    await subjects.where('caseId').equals(id).delete();
    await phases.where('caseId').equals(id).delete();
    await cases.delete(id);
  }

  const purge = ({ kind, id }: TrashRef): Promise<void> =>
    guard(() =>
      db.transaction('rw', dataTables, async () => {
        if (kind === 'case') await purgeCase(id);
        else if (kind === 'subject') await subjects.delete(id);
        else if (kind === 'phase') await phases.delete(id);
        else if (kind === 'session') await purgeSessions([id]);
        else {
          await cases.where('protocolId').equals(id).modify({ protocolId: null });
          await protocols.delete(id);
        }
      }),
    );

  const listTrash = (): Promise<TrashItem[]> =>
    guard(async () => {
      const items: TrashItem[] = [];
      const add = <T extends Entity>(kind: TrashKind, rows: T[], label: (row: T) => string) => {
        for (const r of rows)
          if (r.deletedAt !== null)
            items.push({ kind, id: r.id, name: label(r), deletedAt: r.deletedAt });
      };
      add('case', await cases.toArray(), (r) => r.name);
      add('protocol', await protocols.toArray(), (r) => r.name);
      add('subject', await subjects.toArray(), (r) => r.code);
      add('phase', await phases.toArray(), (r) => [r.label, r.name].filter(Boolean).join(', '));
      add('session', await sessions.toArray(), (r) => r.protocol.name);
      return items.sort((a, b) => b.deletedAt - a.deletedAt);
    });

  let locked = false;

  async function openKey(password: string): Promise<Uint8Array | null> {
    const row = await guard(() => meta.get(LOCK));
    return row ? openWithPassword(password, row.box) : null;
  }

  /** Torna a escriure totes les files amb la clau nova, o sense clau, tot o res. */
  async function rewrite(key: Uint8Array | null, box: SealedBox | null): Promise<void> {
    const previous = vault.key;
    try {
      await guard(() =>
        db.transaction('rw', db.tables, async () => {
          const rows = [];
          for (const table of dataTables) rows.push(await table.toArray());
          vault.key = key;
          for (const [i, table] of dataTables.entries()) await table.bulkPut(rows[i] ?? []);
          if (box) await meta.put({ id: LOCK, box });
          else await meta.delete(LOCK);
        }),
      );
    } catch (e) {
      vault.key = previous;
      throw e;
    }
  }

  const lock: DeviceLock = {
    isLocked: () => locked,
    isEnabled: () => guard(async () => (await meta.get(LOCK)) !== undefined),
    unlock: async (password) => {
      const key = await openKey(password);
      if (!key) return false;
      vault.key = key;
      locked = false;
      return true;
    },
    verify: async (password) => (await openKey(password)) !== null,
    enable: async (password) => {
      const key = vault.key ?? crypto.getRandomValues(new Uint8Array(32));
      // Derivar la clau és lent i asíncron: ha de ser fora de la transacció.
      const box = await sealWithPassword(password, Uint8Array.from(key));
      if (vault.key) await guard(() => meta.put({ id: LOCK, box }));
      else await rewrite(key, box);
    },
    disable: () => rewrite(null, null),
    seal: (text) => vault.sealText(text),
    unseal: (text) => vault.unsealText(text),
  };

  return {
    open: () =>
      guard(async () => {
        await db.open();
        locked = (await meta.get(LOCK)) !== undefined;
      }),
    lock,
    protocols: repositories.protocol,
    cases: repositories.case,
    subjects: repositories.subject,
    phases: repositories.phase,
    sessions: sessionRepository,
    createCase: (entity, initial) =>
      guard(() =>
        db.transaction('rw', cases, subjects, async () => {
          await cases.add(entity);
          await subjects.bulkAdd(initial);
        }),
      ),
    trash: {
      list: listTrash,
      restore: ({ kind, id }) => repositories[kind].restore(id),
      purge,
      purgeExpired: async () => {
        const limit = now() - TRASH_DAYS * DAY;
        const expired = (await listTrash()).filter((i) => i.deletedAt <= limit);
        for (const item of expired) await purge(item);
        return expired.length;
      },
    },
    observe: (query, onValue, onError) => {
      const subscription = liveQuery(query).subscribe(onValue, (e: unknown) => {
        onError(toDataError(e));
      });
      return () => {
        subscription.unsubscribe();
      };
    },
    backup: {
      version: DATA_VERSION,
      read: () =>
        guard(() =>
          db.transaction('r', dataTables, async () => {
            const snapshot: Snapshot = {};
            for (const table of dataTables) snapshot[table.name] = await table.toArray();
            return snapshot;
          }),
        ),
      write: (snapshot, mode) =>
        guard(() =>
          db.transaction('rw', dataTables, async () => {
            for (const table of dataTables) {
              const rows = (snapshot[table.name] ?? []) as { id: Id; updatedAt?: number }[];
              if (mode === 'replace') {
                await table.clear();
                await table.bulkAdd(rows);
                continue;
              }
              const current = (await table.bulkGet(rows.map((r) => r.id))) as typeof rows;
              await table.bulkPut(
                rows.filter((r, i) => {
                  const own = current[i] as (typeof rows)[number] | undefined;
                  return !own || (r.updatedAt ?? 0) > (own.updatedAt ?? 0);
                }),
              );
            }
          }),
        ),
    },
    wipe: async () => {
      await guard(() =>
        db.transaction('rw', db.tables, async () => {
          for (const table of db.tables) await table.clear();
        }),
      );
      vault.key = null;
      locked = false;
    },
  };
}
