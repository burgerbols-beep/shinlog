import { useEffect, useState, useSyncExternalStore } from 'react';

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

const NO_REPOSITORY = () => () => {};

/**
 * A number that changes after every write to runs. Use it as an effect dependency
 * to reload data when runs are created, updated or deleted.
 */
export function useRunsChangeCount(repository: RunRepository | null): number {
  return useSyncExternalStore(
    repository ? (listener) => repository.subscribe(listener) : NO_REPOSITORY,
    () => repository?.changeCount ?? 0,
  );
}
