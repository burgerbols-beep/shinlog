import { randomUUID } from 'expo-crypto';
import { openDatabaseAsync } from 'expo-sqlite';

import { RunRepository } from './run-repository';
import { migrate } from './schema';

/**
 * The only file that opens the database on the phone. Everything else gets the
 * repository from here, so tests can build their own with an in-memory database.
 */

const DATABASE_NAME = 'shinlog.db';

let repository: Promise<RunRepository> | null = null;

/** Opens the database and migrates it on first call. Later calls return the same repository. */
export function getRunRepository(): Promise<RunRepository> {
  if (!repository) {
    repository = (async () => {
      const db = await openDatabaseAsync(DATABASE_NAME);
      await db.execAsync('PRAGMA journal_mode = WAL');
      await migrate(db);
      return new RunRepository(db, randomUUID);
    })();
    // Let a later call try again if opening failed.
    repository.catch(() => {
      repository = null;
    });
  }
  return repository;
}
