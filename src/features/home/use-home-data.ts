import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useRunRepository, useRunsChangeCount, type RunRepositoryState } from '@/data';
import { today, type Day } from '@/domain/day';
import type { Run } from '@/domain/types';

type Loaded = { runs: Run[]; pending: Run[] };

export type HomeData = {
  repositoryState: RunRepositoryState;
  /** Null until the first load has finished. */
  loaded: Loaded | null;
  /** The phone's local date, read again on every load and when the app comes to the front. */
  day: Day;
  /** Set when the latest load failed. `loaded` then still holds the data from before. */
  loadError: Error | null;
  reload: () => void;
};

/** Loads all runs and the pending runs, and again after every write to runs. */
export function useHomeData(): HomeData {
  const repositoryState = useRunRepository();
  const repository = repositoryState.repository;
  const changeCount = useRunsChangeCount(repository);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<Error | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [day, setDay] = useState(today);

  // The screen stays mounted in its tab, so the date must follow when the app is opened the next day.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setDay(today());
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!repository) return;
    let active = true;
    Promise.all([repository.listAll(), repository.listPending()]).then(
      ([runs, pending]) => {
        if (!active) return;
        setLoaded({ runs, pending });
        setDay(today());
        setLoadError(null);
      },
      (error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error : new Error(String(error)));
      },
    );
    return () => {
      active = false;
    };
  }, [repository, changeCount, reloadCount]);

  const reload = () => setReloadCount((count) => count + 1);
  return { repositoryState, loaded, day, loadError, reload };
}
