import { createEvent, createSession, type SessionBundle } from '../domain/session';
import type { BehaviorCode, Id, Phase, Protocol, Subject } from '../domain/types';
import { currentPhase, todayLocal } from '../domain/case';
import { t } from '../i18n';
import type { Problem } from './parseProtocol';
import { key, type TextTable } from './table';

export const FIELDS = ['code', 'start', 'end', 'session', 'date', 'subject', 'comment'] as const;
export type Field = (typeof FIELDS)[number];
export const REQUIRED: readonly Field[] = ['code', 'start'];
/** Posició de cada camp a la taula; null si no hi és. */
export type Mapping = Record<Field, number | null>;

const NAMES: Record<Field, string[]> = {
  code: ['conducta', 'codi', 'behavior', 'code', 'esdeveniment', 'event', 'comportament', 'nom'],
  start: ['inici', 'inici s', 'start', 'start s', 'temps', 'time', 'onset', 'inicio', 'segon'],
  end: ['fi', 'fi s', 'final', 'stop', 'stop s', 'end', 'offset', 'fin'],
  session: ['sessio', 'session', 'observacio', 'observation id', 'sesion'],
  date: ['data', 'date', 'data i hora', 'fecha', 'dia', 'observation date'],
  subject: ['subjecte', 'alumne', 'subject', 'sujeto', 'participant'],
  comment: ['comentari', 'comentaris', 'comment', 'comment start', 'notes', 'observacions'],
};

/** Proposa què és cada columna a partir de la capçalera. */
export function guessMapping(header: string[]): Mapping {
  const names = header.map(key);
  const taken = new Set<number>();
  const result = {} as Mapping;
  for (const field of FIELDS) {
    let at = names.findIndex((n, i) => !taken.has(i) && NAMES[field].includes(n));
    if (at < 0)
      at = names.findIndex(
        (n, i) => !taken.has(i) && NAMES[field].some((x) => x.length > 4 && n.startsWith(x)),
      );
    if (at >= 0) taken.add(at);
    result[field] = at < 0 ? null : at;
  }
  return result;
}

/** «75,5», «1:15», «1:02:03,5»: sempre mil·lisegons; null si no és un temps. */
export function parseTime(text: string): number | null {
  const clean = text.trim().replace(',', '.').replace(/\s*s$/i, '');
  if (!/^\d+(?::\d{1,2}){0,2}(?:\.\d+)?$/.test(clean)) return null;
  const seconds = clean.split(':').reduce((total, part) => total * 60 + Number(part), 0);
  return Math.round(seconds * 1000);
}

/** Dates ISO o dia/mes/any, amb hora o sense; sense hora, les nou del matí. */
export function parseDate(text: string): number | null {
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ,]+(\d{1,2})[:.](\d{2}))?/.exec(text.trim());
  const local = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:[ ,]+(\d{1,2})[:.](\d{2}))?/.exec(
    text.trim(),
  );
  const parts = iso
    ? [iso[1], iso[2], iso[3], iso[4], iso[5]]
    : local
      ? [local[3], local[2], local[1], local[4], local[5]]
      : null;
  if (!parts) return null;
  const [year = 0, month = 0, day = 0, hour = 9, minute = 0] = parts.map((p) =>
    p === undefined ? undefined : Number(p),
  );
  const full = year < 100 ? 2000 + year : year;
  const date = new Date(full, month - 1, day, hour, minute);
  // «31/02» passaria al març sense dir res.
  return date.getMonth() === month - 1 && date.getDate() === day && hour < 24 && minute < 60
    ? date.getTime()
    : null;
}

export interface SessionRow {
  row: number;
  session: string;
  date: number | null;
  subject: string;
  code: string;
  startMs: number;
  endMs: number | null;
  comment: string;
}

/** Llegeix les files; les que no es poden entendre es deixen fora i s'explica per què. */
export function readRows(
  table: TextTable,
  mapping: Mapping,
): { rows: SessionRow[]; problems: Problem[] } {
  const problems: Problem[] = [];
  const rows: SessionRow[] = [];
  table.rows.slice(1).forEach((cells, i) => {
    if (cells.every((c) => c === '')) return;
    const row = i + 2;
    const get = (field: Field) => {
      const at = mapping[field];
      return at === null ? '' : (cells[at] ?? '');
    };
    const warn = (text: string) => {
      problems.push({ where: t('importSessions.problem.row', { row }), text });
    };
    const code = get('code');
    if (!code) {
      warn(t('importSessions.problem.noCode'));
      return;
    }
    const startMs = parseTime(get('start'));
    if (startMs === null) {
      warn(t('importSessions.problem.time', { value: get('start') }));
      return;
    }
    let endMs: number | null = null;
    if (get('end')) {
      endMs = parseTime(get('end'));
      if (endMs === null) {
        warn(t('importSessions.problem.time', { value: get('end') }));
        return;
      }
      if (endMs < startMs) {
        warn(t('importSessions.problem.end'));
        endMs = startMs;
      }
    }
    const day = get('date');
    const date = day ? parseDate(day) : null;
    if (day && date === null) warn(t('importSessions.problem.date', { value: day }));
    rows.push({
      row,
      session: get('session'),
      date,
      subject: get('subject'),
      code,
      startMs,
      endMs,
      comment: get('comment'),
    });
  });
  return { rows, problems };
}

/** Una conducta que té final en alguna fila és un estat. */
export const fileCodes = (rows: SessionRow[]) =>
  [...new Set(rows.map((r) => r.code))].map((name) => ({
    name,
    state: rows.some((r) => r.code === name && r.endMs !== null && r.endMs > r.startMs),
  }));

/** El codi del protocol que es diu igual o té la mateixa abreviatura. */
export const matchCode = (name: string, codes: BehaviorCode[]) =>
  codes.find((c) => key(c.name) === key(name)) ??
  codes.find((c) => key(c.abbreviation) === key(name));

/** Sessions diferents: les que tenen un altre nom o, si no en tenen, una altra data. */
export const groupSessions = (rows: SessionRow[]): SessionRow[][] => {
  const groups = new Map<string, SessionRow[]>();
  for (const r of rows) {
    const id = r.session || String(r.date ?? '');
    groups.set(id, [...(groups.get(id) ?? []), r]);
  }
  return [...groups.values()];
};

/** Converteix les files en sessions acabades d'un cas. */
export function buildSessions(
  rows: SessionRow[],
  target: {
    caseId: Id;
    protocol: Protocol;
    subjects: Subject[];
    phases: Phase[];
    /** Codi del protocol per a cada nom del fitxer; null si no s'importa. */
    codes: ReadonlyMap<string, Id | null>;
    observer: string;
    now: number;
  },
): SessionBundle[] {
  const { protocol, subjects } = target;
  return groupSessions(rows).flatMap((group): SessionBundle[] => {
    const used = group.filter((r) => target.codes.get(r.code));
    if (used.length === 0) return [];
    const startedAt = group.find((r) => r.date !== null)?.date ?? target.now;
    const effectiveMs = Math.max(...group.map((r) => r.endMs ?? r.startMs), 1000);
    const idOf = (r: SessionRow) =>
      r.subject
        ? (subjects.find((s) => key(s.code) === key(r.subject))?.id ?? null)
        : (subjects[0]?.id ?? null);
    const present = [...new Set(used.map(idOf))].filter((id) => id !== null);
    const session = {
      ...createSession(
        protocol,
        {
          caseId: target.caseId,
          phaseId: currentPhase(target.phases, todayLocal(new Date(startedAt)))?.id ?? null,
          observer: target.observer,
          subjectIds: present,
          variables: {},
        },
        target.now,
      ),
      startedAt,
      endedAt: startedAt + effectiveMs,
      effectiveMs,
      origin: 'retrospective' as const,
      status: 'closed' as const,
      notes: group[0]?.session ?? '',
    };
    const events = used.map((r) => {
      const codeId = target.codes.get(r.code) ?? null;
      const state = protocol.codes.find((c) => c.id === codeId)?.kind === 'state';
      return createEvent(session, {
        codeId,
        subjectId: idOf(r),
        startMs: r.startMs,
        endMs: state ? (r.endMs ?? r.startMs) : null,
        comment: r.comment,
      });
    });
    return [{ session, events, intervals: [], comments: [] }];
  });
}
