import type { Entity, Id } from './types';

/** UUID v4. `randomUUID` només existeix en contextos segurs; l'alternativa cobreix la resta. */
export function newId(): Id {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40;
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

export function newEntity(now = Date.now()): Entity {
  return { id: newId(), createdAt: now, updatedAt: now, deletedAt: null };
}
