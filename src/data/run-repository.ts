import type { PainRating, Run, RunSource } from '@/domain/types';

import type { SqlDatabase, SqlValue } from './sql-database';
import { parseTimestampWithOffset, validateRun } from './validation';

/** Fields for a new run. Optional fields left out are stored as empty. */
export type NewRun = Pick<Run, 'endedAt' | 'source'> &
  Partial<Omit<Run, 'endedAt' | 'source'>>;

/** Fields to change on an existing run. Fields left out keep their value. */
export type RunPatch = Partial<Omit<Run, 'id'>>;

export class RunNotFoundError extends Error {
  constructor(id: string) {
    super(`No run with id ${id}`);
    this.name = 'RunNotFoundError';
  }
}

export class DuplicateRunError extends Error {
  constructor(id: string) {
    super(`A run with id ${id} already exists`);
    this.name = 'DuplicateRunError';
  }
}

type RunRow = {
  id: string;
  ended_at: string;
  ended_at_ms: number;
  distance_km: number | null;
  duration_s: number | null;
  pain_during: number | null;
  pain_after: number | null;
  pain_after_at: string | null;
  source: string;
  health_id: string | null;
  note: string | null;
};

const COLUMNS =
  'id, ended_at, ended_at_ms, distance_km, duration_s, pain_during, pain_after, pain_after_at, source, health_id, note';

/** Column for each field a patch can change. Fixed names, never taken from input. */
const COLUMN_FOR: Record<keyof RunPatch, string> = {
  endedAt: 'ended_at',
  distanceKm: 'distance_km',
  durationS: 'duration_s',
  painDuring: 'pain_during',
  painAfter: 'pain_after',
  painAfterAt: 'pain_after_at',
  source: 'source',
  healthId: 'health_id',
  note: 'note',
};

const NEWEST_FIRST = 'ORDER BY ended_at_ms DESC, id DESC';

function toRun(row: RunRow): Run {
  return {
    id: row.id,
    endedAt: row.ended_at,
    distanceKm: row.distance_km,
    durationS: row.duration_s,
    painDuring: row.pain_during as PainRating | null,
    painAfter: row.pain_after as PainRating | null,
    painAfterAt: row.pain_after_at,
    source: row.source as RunSource,
    healthId: row.health_id,
    note: row.note,
  };
}

/** Values in the order of `COLUMNS`. Call only with a validated run. */
function toParams(run: Run): SqlValue[] {
  return [
    run.id,
    run.endedAt,
    parseTimestampWithOffset(run.endedAt) as number,
    run.distanceKm,
    run.durationS,
    run.painDuring,
    run.painAfter,
    run.painAfterAt,
    run.source,
    run.healthId,
    run.note,
  ];
}

/**
 * Stores runs on the device. The rest of the app reads and writes runs only through
 * this class, never with SQL.
 *
 * Every write validates the whole run first and throws `RunValidationError` without
 * touching the database if anything is wrong. After each write that changed data,
 * subscribers are told, so screens can reload.
 */
export class RunRepository {
  private readonly listeners = new Set<() => void>();
  private version = 0;

  constructor(
    private readonly db: SqlDatabase,
    private readonly newId: () => string,
  ) {}

  async create(input: NewRun): Promise<Run> {
    const run: Run = {
      id: input.id ?? this.newId(),
      endedAt: input.endedAt,
      distanceKm: input.distanceKm ?? null,
      durationS: input.durationS ?? null,
      painDuring: input.painDuring ?? null,
      painAfter: input.painAfter ?? null,
      painAfterAt: input.painAfterAt ?? null,
      source: input.source,
      healthId: input.healthId ?? null,
      note: input.note ?? null,
    };
    validateRun(run);

    // One statement, so two creates with the same id cannot both pass a separate check.
    const { changes } = await this.db.runAsync(
      `INSERT INTO runs (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO NOTHING`,
      toParams(run),
    );
    if (changes === 0) throw new DuplicateRunError(run.id);
    this.notify();
    return run;
  }

  async get(id: string): Promise<Run | null> {
    const row = await this.db.getFirstAsync<RunRow>(
      `SELECT ${COLUMNS} FROM runs WHERE id = ?`,
      [id],
    );
    return row ? toRun(row) : null;
  }

  /** All runs, newest first. */
  async listAll(): Promise<Run[]> {
    const rows = await this.db.getAllAsync<RunRow>(`SELECT ${COLUMNS} FROM runs ${NEWEST_FIRST}`, []);
    return rows.map(toRun);
  }

  /** Runs that ended at or after `from` and before `to`, newest first. */
  async listBetween(from: Date, to: Date): Promise<Run[]> {
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      throw new RangeError('listBetween needs two valid dates');
    }
    const rows = await this.db.getAllAsync<RunRow>(
      `SELECT ${COLUMNS} FROM runs WHERE ended_at_ms >= ? AND ended_at_ms < ? ${NEWEST_FIRST}`,
      [from.getTime(), to.getTime()],
    );
    return rows.map(toRun);
  }

  /** Runs that have no after rating yet, newest first. */
  async listPending(): Promise<Run[]> {
    const rows = await this.db.getAllAsync<RunRow>(
      `SELECT ${COLUMNS} FROM runs WHERE pain_after IS NULL ${NEWEST_FIRST}`,
      [],
    );
    return rows.map(toRun);
  }

  /**
   * Changes the given fields and returns the run as stored afterwards.
   *
   * Only the given fields are written, so two updates that overlap in time do not undo
   * each other's changes. Clearing `painAfter` also clears `painAfterAt`, unless the
   * patch sets it.
   */
  async update(id: string, patch: RunPatch): Promise<Run> {
    const existing = await this.get(id);
    if (!existing) throw new RunNotFoundError(id);

    const changes: RunPatch = withoutUndefined(patch);
    if (changes.painAfter === null && !('painAfterAt' in changes)) changes.painAfterAt = null;

    validateRun({ ...existing, ...changes, id });

    const fields = Object.keys(changes) as (keyof RunPatch)[];
    if (fields.length > 0) {
      const assignments: string[] = [];
      const values: SqlValue[] = [];
      for (const field of fields) {
        assignments.push(`${COLUMN_FOR[field]} = ?`);
        values.push(changes[field] ?? null);
        if (field === 'endedAt') {
          assignments.push('ended_at_ms = ?');
          values.push(parseTimestampWithOffset(changes.endedAt as string) as number);
        }
      }
      await this.db.runAsync(`UPDATE runs SET ${assignments.join(', ')} WHERE id = ?`, [
        ...values,
        id,
      ]);
      this.notify();
    }

    const updated = await this.get(id);
    if (!updated) throw new RunNotFoundError(id);
    return updated;
  }

  /** Deletes the run. Returns false if there was no run with that id. */
  async delete(id: string): Promise<boolean> {
    const { changes } = await this.db.runAsync('DELETE FROM runs WHERE id = ?', [id]);
    if (changes > 0) this.notify();
    return changes > 0;
  }

  /** Calls `listener` after every write that changed data. Returns a function that unsubscribes. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Goes up by one after every write that changed data. */
  get changeCount(): number {
    return this.version;
  }

  private notify(): void {
    this.version++;
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (error) {
        // The write is already saved. A failing listener must not make it look failed.
        console.error('Run change listener failed', error);
      }
    }
  }
}

function withoutUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as Partial<T>;
}
