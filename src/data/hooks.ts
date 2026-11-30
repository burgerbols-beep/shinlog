import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { getRunRepository } from './database';
import type { RunRepository } from './run-repository';

/** The run repository, or null while the database is opening. */
export function useRunRepository(): RunRepository | null {
  const [repository, setRepository] = useState<RunRepository | null>(null);

  useEffect(() => {
    let active = true;
    getRunRepository().then(
      (opened) => {
        if (active) setRepository(opened);
      },
      (error) => console.error('Could not open the database', error),
    );
    return () => {
      active = false;
    };
  }, []);

  return repository;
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
