import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isTemplate, TEMPLATES } from '../domain/templates';
import type { Id } from '../domain/types';
import type { DataError, DataStore } from './store';

export const DataContext = createContext<DataStore | null>(null);

export function useStore(): DataStore {
  const store = useContext(DataContext);
  if (!store) throw new Error('Falta DataContext');
  return store;
}

/**
 * Subscriu el component a una consulta. `undefined` vol dir que encara carrega.
 * La consulta ha de ser estable (useCallback). Els errors arriben a l'ErrorBoundary.
 */
export function useLive<T>(query: () => Promise<T>): T | undefined {
  const store = useStore();
  const [result, setResult] = useState<{ query: () => Promise<T>; value: T }>();
  const [error, setError] = useState<DataError>();
  useEffect(
    () =>
      store.observe(
        query,
        (value) => {
          setResult({ query, value });
        },
        setError,
      ),
    [store, query],
  );
  if (error) throw error;
  return result?.query === query ? result.value : undefined;
}

export const useCases = () => useLive(useStore().cases.list);
export const useOwnProtocols = () => useLive(useStore().protocols.list);
export const useAllSubjects = () => useLive(useStore().subjects.list);
export const useAllPhases = () => useLive(useStore().phases.list);
export const useAllSessions = () => useLive(useStore().sessions.list);
/** Hi ha contrasenya d'accés en aquest dispositiu. */
export const useLockEnabled = () => useLive(useStore().lock.isEnabled);
export const useTrash = () => useLive(useStore().trash.list);

/** Protocols propis i, a continuació, les plantilles. */
export function useProtocols() {
  const own = useOwnProtocols();
  return useMemo(() => own && [...own, ...TEMPLATES], [own]);
}

export function useCase(id: Id) {
  const { cases } = useStore();
  return useLive(useCallback(() => cases.get(id), [cases, id]));
}
export function useProtocol(id: Id) {
  const { protocols } = useStore();
  return useLive(
    useCallback(
      () =>
        isTemplate(id)
          ? Promise.resolve(TEMPLATES.find((p) => p.id === id) ?? null)
          : protocols.get(id),
      [protocols, id],
    ),
  );
}
export function useSubjects(caseId: Id) {
  const { subjects } = useStore();
  return useLive(useCallback(() => subjects.listByCase(caseId), [subjects, caseId]));
}
export function usePhases(caseId: Id) {
  const { phases } = useStore();
  return useLive(useCallback(() => phases.listByCase(caseId), [phases, caseId]));
}
/** Sessions d'un cas amb tot el contingut, de la més recent a la més antiga. */
export function useCaseBundles(caseId: Id) {
  const { sessions } = useStore();
  return useLive(
    useCallback(
      async () =>
        (await sessions.loadByCase(caseId)).sort(
          (a, b) => b.session.startedAt - a.session.startedAt,
        ),
      [sessions, caseId],
    ),
  );
}
export function useBundle(sessionId: Id) {
  const { sessions } = useStore();
  return useLive(useCallback(() => sessions.load(sessionId), [sessions, sessionId]));
}
/** Les sessions més recents de tots els casos. */
export function useRecentBundles(limit: number) {
  const { sessions, cases } = useStore();
  return useLive(
    useCallback(async () => {
      // Les sessions d'un cas que és a la paperera no s'han d'ensenyar.
      const active = new Set((await cases.list()).map((c) => c.id));
      const recent = (await sessions.list())
        .filter((s) => active.has(s.caseId))
        .sort((a, b) => b.startedAt - a.startedAt)
        .slice(0, limit);
      const bundles = await Promise.all(recent.map((s) => sessions.load(s.id)));
      return bundles.filter((b) => b !== null);
    }, [sessions, cases, limit]),
  );
}
export function useHistory(sessionId: Id) {
  const { sessions } = useStore();
  return useLive(useCallback(() => sessions.history(sessionId), [sessions, sessionId]));
}
