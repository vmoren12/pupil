import Dexie, { type Transaction } from 'dexie';
import { defaultMethod } from '../domain/methods';
import { defaultAntecedents, defaultConsequences } from '../domain/templates';
import type { Protocol } from '../domain/types';

export interface SchemaVersion {
  version: number;
  stores: Record<string, string | null>;
  upgrade?: (tx: Transaction) => PromiseLike<unknown>;
}

/**
 * Historial de versions de l'esquema. Una versió publicada no es modifica mai: els canvis
 * s'afegeixen al final, amb `upgrade` quan cal transformar dades desades.
 * Cada versió nova necessita una prova a tests/unit/migrations.test.ts.
 */
export const SCHEMA: SchemaVersion[] = [
  {
    version: 1,
    stores: {
      protocols: 'id',
      cases: 'id, protocolId',
      subjects: 'id, caseId',
      phases: 'id, caseId',
      sessions: 'id, caseId, startedAt, [protocol.id+protocol.version]',
      events: 'id, sessionId, [sessionId+startMs]',
      intervals: 'id, sessionId, [sessionId+index]',
      comments: 'id, sessionId',
    },
  },
  {
    version: 2,
    stores: { history: 'id, sessionId' },
    // La valoració passa a fer servir els codis com a ítems, i els protocols ja porten llistes ABC.
    upgrade: (tx) =>
      tx
        .table<Protocol>('protocols')
        .toCollection()
        .modify((p) => {
          if (
            p.method.id === 'rating' &&
            !Array.isArray((p.method.params as { slots?: unknown }).slots)
          )
            p.method = defaultMethod('rating');
          if (p.antecedents.length === 0) p.antecedents = defaultAntecedents(p.id);
          if (p.consequences.length === 0) p.consequences = defaultConsequences(p.id);
        }),
  },
  // Clau de xifratge, tancada amb la contrasenya. Una versió posterior que hagi de transformar
  // contingut no ho podrà fer aquí si està xifrat: caldrà fer-ho després de desblocar.
  { version: 3, stores: { meta: 'id' } },
];

/** La versió 3 no toca les dades: les còpies fetes amb la 2 i amb la 3 són iguals. */
export const DATA_VERSION = 2;

export function openSchema(name: string, versions: SchemaVersion[] = SCHEMA): Dexie {
  const db = new Dexie(name);
  for (const v of versions) {
    const version = db.version(v.version).stores(v.stores);
    if (v.upgrade) version.upgrade(v.upgrade);
  }
  return db;
}
