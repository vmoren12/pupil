import { newId } from '../domain/id';
import { defaultMethod } from '../domain/methods';
import { CODE_COLORS } from '../domain/palette';
import type {
  BehaviorCode,
  Consequence,
  ContextVariable,
  Method,
  MethodId,
  Protocol,
} from '../domain/types';
import { FUNCTIONS, KINDS, METHODS, SCOPES, VALENCES, VARIABLE_TYPES } from './protocolSheets';

const FORMAT = 'pupil-protocol';
/** Nom del format abans que l'app es digués PUPIL: aquests protocols també es poden importar. */
const LEGACY_FORMAT = 'observia-protocol';
const VERSION = 1;

export const protocolJson = (protocol: Protocol) =>
  JSON.stringify({ format: FORMAT, version: VERSION, protocol }, null, 2);

type Loose = Record<string, unknown>;
const object = (v: unknown): Loose | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Loose) : null;
const text = (v: unknown, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : '');
const rows = (v: unknown): Loose[] =>
  Array.isArray(v) ? v.map(object).filter((x): x is Loose => x !== null && text(x.id) !== '') : [];
const texts = (v: unknown) => (Array.isArray(v) ? v.map((x) => text(x)).filter(Boolean) : []);
const one = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.find((o) => o === v) ?? fallback;

/** Cada paràmetre ha de ser del mateix tipus que el de partida; si no, es deixa el de partida. */
function readMethod(value: unknown): Method {
  const given = object(value);
  const base = defaultMethod(one<MethodId>(given?.id, METHODS, 'mixed'));
  const params = object(given?.params) ?? {};
  const merged = Object.fromEntries(
    Object.entries(base.params as Loose).map(([name, fallback]) => {
      const v = params[name];
      if (Array.isArray(fallback)) return [name, texts(v).length > 0 ? texts(v) : fallback];
      if (typeof fallback === 'number') {
        if (v === null && name === 'sessionMinutes') return [name, null];
        return [
          name,
          typeof v === 'number' && Number.isFinite(v) && v >= Math.min(1, fallback) ? v : fallback,
        ];
      }
      return [name, v === 'fixed' || v === 'random' ? v : fallback];
    }),
  );
  return { id: base.id, params: merged } as unknown as Method;
}

/**
 * Llegeix un protocol d'un fitxer. Només en pren els camps coneguts i amb el tipus correcte: un
 * fitxer fet a mà, o manipulat, no pot deixar dades que l'app no sàpiga mostrar.
 */
export function readProtocolJson(content: string): Protocol | 'invalid' | 'newer' {
  let file: Loose | null = null;
  try {
    file = object(JSON.parse(content));
  } catch {
    return 'invalid';
  }
  const p = object(file?.protocol);
  if ((file?.format !== FORMAT && file?.format !== LEGACY_FORMAT) || !p) return 'invalid';
  if (typeof file.version !== 'number' || file.version > VERSION) return 'newer';
  const groups = rows(p.groups).map((g) => ({
    id: text(g.id),
    name: text(g.name),
    exclusive: g.exclusive === true,
    exhaustive: g.exhaustive === true,
  }));
  const codes = rows(p.codes).map((c, i): BehaviorCode => ({
    id: text(c.id),
    name: text(c.name, 200),
    abbreviation: text(c.abbreviation, 4),
    kind: one(c.kind, KINDS, 'point'),
    groupId: groups.find((g) => g.id === c.groupId)?.id ?? null,
    color: /^#[0-9a-f]{6}$/.test(text(c.color))
      ? text(c.color)
      : (CODE_COLORS[i % CODE_COLORS.length]?.hex ?? CODE_COLORS[0].hex),
    shortcut: /^[a-z0-9]$/.test(text(c.shortcut)) ? text(c.shortcut) : '',
    definition: text(c.definition),
    inclusion: text(c.inclusion),
    exclusion: text(c.exclusion),
    example: text(c.example),
    counterexample: text(c.counterexample),
    valence: one(c.valence, VALENCES, 'neutral'),
    replacementCodeId: text(c.replacementCodeId) || null,
  }));
  const known = new Set(codes.map((c) => c.id));
  for (const c of codes)
    if (c.replacementCodeId && !known.has(c.replacementCodeId)) c.replacementCodeId = null;
  const now = Date.now();
  return {
    id: text(p.id) || newId(),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    name: text(p.name, 200),
    description: text(p.description),
    author: text(p.author, 200),
    version: typeof p.version === 'number' && p.version >= 1 ? Math.floor(p.version) : 1,
    origin: 'own',
    method: readMethod(p.method),
    codes,
    groups,
    modifiers: rows(p.modifiers).map((m) => ({
      id: text(m.id),
      name: text(m.name, 200),
      values: texts(m.values),
      codeIds: texts(m.codeIds).filter((id) => known.has(id)),
    })),
    variables: rows(p.variables).map((v): ContextVariable => ({
      id: text(v.id),
      name: text(v.name, 200),
      scope: one(v.scope, SCOPES, 'session'),
      type: one(v.type, VARIABLE_TYPES, 'text'),
      options: texts(v.options),
      required: v.required === true,
    })),
    antecedents: rows(p.antecedents).map((a) => ({ id: text(a.id), label: text(a.label, 200) })),
    consequences: rows(p.consequences).map((c): Consequence => ({
      id: text(c.id),
      label: text(c.label, 200),
      fn: FUNCTIONS.find((f) => f === c.fn) ?? null,
    })),
    alerts: {
      sound: object(p.alerts)?.sound !== false,
      vibration: object(p.alerts)?.vibration !== false,
    },
  };
}
