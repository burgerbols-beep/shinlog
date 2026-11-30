import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { getRunRepository } from './database';
import type { RunRepository } from './run-repository';

export type RunRepositoryState =
  | { status: 'opening'; repository: null; error: null }
  | { status: 'ready'; repository: RunRepository; error: null }
  | { status: 'failed'; repository: null; error: Error; retry: () => void };

/**
 * The run repository once the database is open. If opening fails, the state says so
 * and has a `retry` the screen can offer, instead of staying on "opening" for ever.
 */
export function useRunRepository(): RunRepositoryState {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<
    { attempt: number; repository: RunRepository } | { attempt: number; error: Error } | null
  >(null);

  useEffect(() => {
    let active = true;
    getRunRepository().then(
      (repository) => {
        if (active) setResult({ attempt, repository });
      },
      (error: unknown) => {
        console.error('Could not open the database', error);
        if (active) {
          setResult({ attempt, error: error instanceof Error ? error : new Error(String(error)) });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  if (result && result.attempt === attempt) {
    if ('repository' in result) {
      return { status: 'ready', repository: result.repository, error: null };
    }
    return {
      status: 'failed',
      repository: null,
      error: result.error,
      retry: () => setAttempt((current) => current + 1),
    };
  }
  return { status: 'opening', repository: null, error: null };
}

/**
 * A number that changes after every write to runs. Use it as an effect dependency
 * to reload data when runs are created, updated or deleted.
 */
export function useRunsChangeCount(repository: RunRepository | null): number {
  // Stable per repository, so React does not resubscribe on every render.
  const subscribe = useCallback(
    (listener: () => void) => (repository ? repository.subscribe(listener) : () => {}),
    [repository],
  );
  return useSyncExternalStore(subscribe, () => repository?.changeCount ?? 0);
}
