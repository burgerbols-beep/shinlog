import type { SqlDatabase } from './sql-database';

/**
 * Schema migrations, applied in order. Each entry moves the database from
 * `user_version` = its index to its index + 1. Never edit a migration that has
 * shipped: add a new one instead.
 *
 * Columns follow PRD.md section 4.1. `ended_at` keeps the text with its UTC offset,
 * which decides the calendar day of a run. `ended_at_ms` is the same instant in
 * milliseconds since the epoch, used for ordering and time ranges, because ISO
 * strings with different offsets do not sort in time order.
 */
export const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE runs (
    id TEXT PRIMARY KEY NOT NULL,
    ended_at TEXT NOT NULL,
    ended_at_ms INTEGER NOT NULL,
    distance_km REAL CHECK (distance_km IS NULL OR distance_km >= 0),
    duration_s INTEGER CHECK (duration_s IS NULL OR duration_s >= 0),
    pain_during INTEGER CHECK (pain_during IS NULL OR pain_during BETWEEN 0 AND 10),
    pain_after INTEGER CHECK (pain_after IS NULL OR pain_after BETWEEN 0 AND 10),
    pain_after_at TEXT,
    source TEXT NOT NULL CHECK (source IN ('manual', 'health')),
    health_id TEXT,
    note TEXT
  );
  CREATE INDEX runs_ended_at_ms ON runs (ended_at_ms);
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/** Brings the database to the latest schema. Safe to call on every app start. */
export async function migrate(db: SqlDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  const current = row?.user_version ?? 0;

  if (current > SCHEMA_VERSION) {
    throw new Error(
      `Database schema version ${current} is newer than this app supports (${SCHEMA_VERSION}).`,
    );
  }

  for (let version = current; version < SCHEMA_VERSION; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      // PRAGMA does not take bound parameters. The value is a number from this file.
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
