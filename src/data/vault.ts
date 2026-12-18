import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import type { DBCore, DBCoreCursor, DBCoreTable, Middleware } from 'dexie';
import { fromBase64, toBase64 } from './crypto';

const NONCE = 24;
/** Taula que guarda la clau tancada amb la contrasenya: és l'única que no es xifra. */
export const META = 'meta';
const TEXT_MARK = 'xifrat:';

type Row = Record<string, unknown>;

/**
 * Xifratge de les dades del dispositiu. La clau només és a la memòria mentre l'app és oberta.
 * El xifrador és síncron a posta: IndexedDB tanca la transacció si s'hi espera res que no sigui
 * d'IndexedDB, i WebCrypto és sempre asíncron.
 */
export class Vault {
  key: Uint8Array | null = null;

  private seal(text: string, context: string): Uint8Array {
    if (!this.key) throw new Error('Falta la clau');
    const nonce = crypto.getRandomValues(new Uint8Array(NONCE));
    const cipher = xchacha20poly1305(this.key, nonce, new TextEncoder().encode(context));
    const content = cipher.encrypt(new TextEncoder().encode(text));
    const out = new Uint8Array(NONCE + content.length);
    out.set(nonce);
    out.set(content, NONCE);
    return out;
  }

  private unseal(bytes: Uint8Array, context: string): string {
    if (!this.key) throw new Error('Les dades estan blocades');
    const nonce = bytes.subarray(0, NONCE);
    const cipher = xchacha20poly1305(this.key, nonce, new TextEncoder().encode(context));
    return new TextDecoder().decode(cipher.decrypt(bytes.subarray(NONCE)));
  }

  /** Per al que es desa fora de la base de dades. Sense clau, el text queda igual. */
  sealText(text: string): string {
    return this.key ? TEXT_MARK + toBase64(this.seal(text, 'text')) : text;
  }
  unsealText(text: string): string {
    return text.startsWith(TEXT_MARK)
      ? this.unseal(fromBase64(text.slice(TEXT_MARK.length)), 'text')
      : text;
  }

  /**
   * Fila tal com es desa: els camps que la base de dades necessita per buscar, a la vista, i la
   * resta, xifrada. El context lliga el contingut a la seva fila: no es pot canviar de lloc.
   */
  private sealRow(table: DBCoreTable, row: Row): Row {
    if (!this.key || 'sealed' in row) return row;
    const visible: Row = {};
    for (const { keyPath } of [table.schema.primaryKey, ...table.schema.indexes])
      for (const path of [keyPath ?? []].flat()) copyPath(row, visible, path.split('.'));
    visible.sealed = this.seal(JSON.stringify(row), `${table.name}:${String(row.id)}`);
    return visible;
  }

  private openRow(table: string, row: Row): Row {
    if (!(row as Row | undefined)?.sealed) return row;
    return JSON.parse(this.unseal(row.sealed as Uint8Array, `${table}:${String(row.id)}`)) as Row;
  }

  /** Es posa a tocar d'IndexedDB: tota la resta de Dexie, i l'app, veuen les dades obertes. */
  middleware(): Middleware<DBCore> {
    return {
      stack: 'dbcore',
      name: 'xifratge',
      level: -10,
      create: (down) => ({
        ...down,
        table: (name) => {
          const table = down.table(name);
          if (name === META) return table;
          const open = (row: Row) => this.openRow(name, row);
          return {
            ...table,
            mutate: (req) =>
              table.mutate(
                req.type === 'add' || req.type === 'put'
                  ? { ...req, values: req.values.map((v: Row) => this.sealRow(table, v)) }
                  : req,
              ),
            get: (req) => table.get(req).then(open),
            getMany: (req) => table.getMany(req).then((rows: Row[]) => rows.map(open)),
            query: (req) =>
              table
                .query(req)
                .then((res) =>
                  req.values ? { ...res, result: (res.result as Row[]).map(open) } : res,
                ),
            openCursor: (req) =>
              table
                .openCursor(req)
                .then((cursor) => (cursor && req.values ? openCursor(cursor, open) : cursor)),
          };
        },
      }),
    };
  }
}

function copyPath(from: Row, to: Row, [head, ...rest]: string[]): void {
  if (head === undefined) return;
  const value = from[head];
  if (value === undefined || value === null) return;
  if (rest.length === 0) to[head] = value;
  else copyPath(value as Row, (to[head] ??= {}) as Row, rest);
}

/** Els cursors d'IndexedDB només funcionen cridats sobre l'objecte original. */
function openCursor(cursor: DBCoreCursor, open: (row: Row) => Row): DBCoreCursor {
  return Object.create(cursor, {
    continue: {
      value: (key?: unknown) => {
        cursor.continue(key);
      },
    },
    continuePrimaryKey: {
      value: (key: unknown, primaryKey: unknown) => {
        cursor.continuePrimaryKey(key, primaryKey);
      },
    },
    key: { get: () => cursor.key as unknown },
    primaryKey: { get: () => cursor.primaryKey as unknown },
    value: { get: () => open(cursor.value as Row) },
  }) as DBCoreCursor;
}
