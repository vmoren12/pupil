import type { Id, Session } from '../domain/types';
import { openWithPassword, sealWithPassword, tooCostly, type SealedBox } from './crypto';
import type { DataStore, Snapshot } from './store';

const FORMAT = 'pupil-copia';
/** Nom del format abans que l'app es digués PUPIL: aquestes còpies també es poden restaurar. */
const LEGACY_FORMAT = 'observia-copia';

interface Plain {
  format: typeof FORMAT;
  version: number;
  createdAt: string;
  data: Snapshot;
}
interface Encrypted {
  format: typeof FORMAT;
  encrypted: SealedBox;
}

export type BackupProblem = 'invalid' | 'newer' | 'needsPassword' | 'wrongPassword';
export class BackupError extends Error {
  constructor(readonly problem: BackupProblem) {
    super(`Còpia no vàlida: ${problem}`);
  }
}

/** Només el que cal per obrir un cas en un altre dispositiu; amb `sessionIds`, només aquestes. */
function onlyCase(all: Snapshot, caseId: Id, sessionIds?: Id[]): Snapshot {
  type Row = { id: Id; caseId?: Id; sessionId?: Id; protocolId?: Id | null };
  const rows = (table: string) => (all[table] ?? []) as Row[];
  const cases = rows('cases').filter((c) => c.id === caseId);
  const sessions = rows('sessions').filter(
    (s) => s.caseId === caseId && (!sessionIds || sessionIds.includes(s.id)),
  );
  const ids = new Set(sessions.map((s) => s.id));
  const used = new Set([
    ...cases.map((c) => c.protocolId),
    ...sessions.map((s) => (s as unknown as Session).protocol.id),
  ]);
  const result: Snapshot = { cases, sessions };
  result.protocols = rows('protocols').filter((p) => used.has(p.id));
  for (const table of ['subjects', 'phases'])
    result[table] = rows(table).filter((r) => r.caseId === caseId);
  for (const table of ['events', 'intervals', 'comments', 'history'])
    result[table] = rows(table).filter((r) => r.sessionId !== undefined && ids.has(r.sessionId));
  return result;
}

/**
 * Text de la còpia, completa o d'un sol cas; amb contrasenya, xifrada amb AES-GCM. La d'un cas té
 * el mateix format: en recuperar-la, es fusiona amb el que ja hi ha.
 */
export async function createBackup(
  store: DataStore,
  password: string,
  caseId?: Id,
  sessionIds?: Id[],
): Promise<string> {
  const all = await store.backup.read();
  const plain: Plain = {
    format: FORMAT,
    version: store.backup.version,
    createdAt: new Date().toISOString(),
    data: caseId === undefined ? all : onlyCase(all, caseId, sessionIds),
  };
  if (!password) return JSON.stringify(plain);
  const result: Encrypted = {
    format: FORMAT,
    encrypted: await sealWithPassword(password, new TextEncoder().encode(JSON.stringify(plain))),
  };
  return JSON.stringify(result);
}

function parse(text: string): Partial<Plain & Encrypted> {
  try {
    const value: unknown = JSON.parse(text);
    if (
      value &&
      typeof value === 'object' &&
      [FORMAT, LEGACY_FORMAT].includes((value as Plain).format as string)
    )
      return value as Partial<Plain & Encrypted>;
  } catch {
    // Es respon igual que a un fitxer d'un altre format.
  }
  throw new BackupError('invalid');
}

/** Llegeix i comprova una còpia sense escriure res. */
export async function readBackup(
  text: string,
  password: string,
  currentVersion: number,
): Promise<{ data: Snapshot; cases: number; sessions: number }> {
  let backup = parse(text);
  if (backup.encrypted) {
    if (!password) throw new BackupError('needsPassword');
    if (tooCostly(backup.encrypted)) throw new BackupError('invalid');
    const opened = await openWithPassword(password, backup.encrypted);
    if (!opened) throw new BackupError('wrongPassword');
    backup = parse(new TextDecoder().decode(opened));
  }
  const { data, version } = backup;
  if (!data || typeof data !== 'object' || typeof version !== 'number')
    throw new BackupError('invalid');
  if (version > currentVersion) throw new BackupError('newer');
  const valid = Object.values(data).every(
    (rows) =>
      Array.isArray(rows) &&
      rows.every((r) => typeof (r as { id?: unknown } | null)?.id === 'string'),
  );
  if (!valid) throw new BackupError('invalid');
  return { data, cases: data.cases?.length ?? 0, sessions: data.sessions?.length ?? 0 };
}
