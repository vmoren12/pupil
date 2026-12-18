import type { Change, SessionBundle } from '../domain/session';
import type { Case, Entity, Id, Phase, Protocol, Session, Subject } from '../domain/types';

/**
 * Contracte de la capa de dades. La interfície només depèn d'aquest fitxer: per afegir
 * sincronització n'hi haurà prou amb una altra implementació de `DataStore`.
 */
export interface Repository<T extends Entity> {
  /** Torna l'entitat activa, o null si no existeix o és a la paperera. */
  get(id: Id): Promise<T | null>;
  /** Entitats actives, per ordre de creació. */
  list(): Promise<T[]>;
  /**
   * Crea o actualitza. Posa `updatedAt` i no toca mai l'estat de paperera: desar un
   * esborrany endarrerit no pot ressuscitar una entitat esborrada.
   */
  save(entity: T): Promise<T>;
  trash(id: Id): Promise<void>;
  restore(id: Id): Promise<void>;
}

export interface ChildRepository<T extends Entity> extends Repository<T> {
  listByCase(caseId: Id): Promise<T[]>;
}

/** Correcció feta després de tancar la sessió. */
export interface HistoryEntry {
  id: Id;
  sessionId: Id;
  at: number;
  changes: Change[];
}

export interface SessionRepository extends ChildRepository<Session> {
  /** Desa la sessió nova i, si cal, el cas que s'hi estrena, tot o res. */
  start(session: Session, newCase: { entity: Case; subjects: Subject[] } | null): Promise<void>;
  load(id: Id): Promise<SessionBundle | null>;
  loadByCase(caseId: Id): Promise<SessionBundle[]>;
  /** Escriu els canvis alhora; amb `log`, en deixa constància a l'historial. */
  apply(sessionId: Id, changes: Change[], log: boolean): Promise<void>;
  history(sessionId: Id): Promise<HistoryEntry[]>;
}

/** Contingut complet de la base de dades, per taules. */
export type Snapshot = Record<string, { id: Id }[]>;

export type TrashKind = 'case' | 'protocol' | 'subject' | 'phase' | 'session';

export interface TrashItem {
  kind: TrashKind;
  id: Id;
  name: string;
  deletedAt: number;
}
export type TrashRef = Pick<TrashItem, 'kind' | 'id'>;

/** Contrasenya d'accés, que és també la que protegeix la clau de xifratge de les dades. */
export interface DeviceLock {
  /** Hi ha contrasenya i encara no s'ha escrit. Se sap després d'`open`. */
  isLocked(): boolean;
  isEnabled(): Promise<boolean>;
  /** Torna fals si la contrasenya no és la bona. */
  unlock(password: string): Promise<boolean>;
  verify(password: string): Promise<boolean>;
  /** Posa la contrasenya i ho xifra tot, o la canvia si ja n'hi havia. */
  enable(password: string): Promise<void>;
  /** Treu la contrasenya i ho desxifra tot. */
  disable(): Promise<void>;
  /** Protegeixen el que es desa fora de la base de dades; sense contrasenya no canvien res. */
  seal(text: string): string;
  unseal(text: string): string;
}

export interface DataStore {
  open(): Promise<void>;
  lock: DeviceLock;
  protocols: Repository<Protocol>;
  cases: Repository<Case>;
  subjects: ChildRepository<Subject>;
  phases: ChildRepository<Phase>;
  sessions: SessionRepository;
  /** Crea un cas amb els seus subjectes inicials, tot o res. */
  createCase(entity: Case, subjects: Subject[]): Promise<void>;
  trash: {
    list(): Promise<TrashItem[]>;
    restore(item: TrashRef): Promise<void>;
    /** Esborra definitivament, amb tot el que en depèn. */
    purge(item: TrashRef): Promise<void>;
    /** Buida el que fa més de 30 dies que hi és i diu quants elements eren. */
    purgeExpired(): Promise<number>;
  };
  /** Executa la consulta ara i cada vegada que canvien les dades que llegeix. */
  observe<T>(
    query: () => Promise<T>,
    onValue: (value: T) => void,
    onError: (error: DataError) => void,
  ): () => void;
  backup: {
    /** Última versió de l'esquema que va canviar la forma de les dades. */
    version: number;
    read(): Promise<Snapshot>;
    /** Fusionar conserva, de cada element, la versió més recent; substituir ho canvia tot. */
    write(snapshot: Snapshot, mode: 'merge' | 'replace'): Promise<void>;
  };
  /** Esborra totes les dades del dispositiu. */
  wipe(): Promise<void>;
}

export const TRASH_DAYS = 30;

export type DataErrorKind = 'quota' | 'newerVersion' | 'unavailable' | 'unknown';

export class DataError extends Error {
  constructor(
    readonly kind: DataErrorKind,
    cause: unknown,
  ) {
    super(`Error d'emmagatzematge: ${kind}`, { cause });
    // No es pot dir «DataError»: Dexie el confondria amb un error seu i l'embolcallaria.
    this.name = 'StorageError';
  }
}
