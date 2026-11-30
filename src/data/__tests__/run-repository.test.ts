import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  DuplicateRunError,
  RunNotFoundError,
  RunRepository,
  type NewRun,
} from '../run-repository';
import { migrate, SCHEMA_VERSION } from '../schema';
import { openNodeSqliteDatabase, type NodeSqliteDatabase } from '../testing/node-sqlite-database';
import { RunValidationError } from '../validation';

const ID_1 = '00000000-0000-4000-8000-000000000001';
const ID_2 = '00000000-0000-4000-8000-000000000002';
const ID_3 = '00000000-0000-4000-8000-000000000003';
const HEALTH_ID = '11111111-1111-4111-8111-111111111111';

function sequentialIds() {
  let next = 100;
  return () => `00000000-0000-4000-8000-${String(next++).padStart(12, '0')}`;
}

async function openRepository(db: NodeSqliteDatabase = openNodeSqliteDatabase()) {
  await migrate(db);
  return { db, repository: new RunRepository(db, sequentialIds()) };
}

const minimal: NewRun = { endedAt: '2026-11-30T18:05:00+01:00', source: 'manual' };

describe('migrate', () => {
  it('creates the schema on an empty database and is safe to run again', async () => {
    const db = openNodeSqliteDatabase();
    await migrate(db);
    await migrate(db);
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
    expect(row?.user_version).toBe(SCHEMA_VERSION);
  });

  it('refuses a database from a newer app version', async () => {
    const db = openNodeSqliteDatabase();
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION + 1}`);
    await expect(migrate(db)).rejects.toThrow(/newer than this app supports/);
  });
});

describe('RunRepository', () => {
  describe('create and get', () => {
    it('returns a run with all fields set exactly as stored', async () => {
      const { repository } = await openRepository();
      const input: NewRun = {
        id: ID_1,
        endedAt: '2026-11-30T18:05:00+01:00',
        distanceKm: 7.25,
        durationS: 2580,
        painDuring: 4,
        painAfter: 0,
        painAfterAt: '2026-11-30T20:10:30.500+01:00',
        source: 'health',
        healthId: HEALTH_ID,
        note: 'Gravel, new shoes, "felt ok", left shin',
      };

      const created = await repository.create(input);

      expect(created).toEqual(input);
      expect(await repository.get(ID_1)).toEqual(input);
    });

    it('stores optional fields left out as empty, not as 0 or empty text', async () => {
      const { repository } = await openRepository();

      const created = await repository.create(minimal);

      expect(await repository.get(created.id)).toEqual({
        id: created.id,
        endedAt: minimal.endedAt,
        distanceKm: null,
        durationS: null,
        painDuring: null,
        painAfter: null,
        painAfterAt: null,
        source: 'manual',
        healthId: null,
        note: null,
      });
    });

    it('gives a new run an id when none is given', async () => {
      const { repository } = await openRepository();
      const created = await repository.create(minimal);
      expect(created.id).toBe('00000000-0000-4000-8000-000000000100');
    });

    it('refuses a second run with the same id', async () => {
      const { repository } = await openRepository();
      await repository.create({ ...minimal, id: ID_1 });
      await expect(repository.create({ ...minimal, id: ID_1 })).rejects.toThrow(DuplicateRunError);
    });

    it('refuses the same id when two creates overlap in time', async () => {
      const { repository } = await openRepository();
      const results = await Promise.allSettled([
        repository.create({ ...minimal, id: ID_1, note: 'first' }),
        repository.create({ ...minimal, id: ID_1, note: 'second' }),
      ]);
      expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
      const rejected = results.find((result) => result.status === 'rejected');
      expect((rejected as PromiseRejectedResult).reason).toBeInstanceOf(DuplicateRunError);
      expect(await repository.listAll()).toHaveLength(1);
    });

    it('returns null for an unknown id', async () => {
      const { repository } = await openRepository();
      expect(await repository.get(ID_1)).toBeNull();
    });
  });

  describe('validation', () => {
    it.each([11, -1, 3.5])('refuses pain during %p with a clear message', async (pain) => {
      const { repository } = await openRepository();
      const attempt = repository.create({ ...minimal, painDuring: pain as never });
      await expect(attempt).rejects.toThrow(RunValidationError);
      await expect(attempt).rejects.toThrow(
        `painDuring must be a whole number from 0 to 10, got ${pain}`,
      );
      expect(await repository.listAll()).toEqual([]);
    });

    it.each([11, -1, 3.5])('refuses pain after %p', async (pain) => {
      const { repository } = await openRepository();
      await expect(
        repository.create({
          ...minimal,
          painAfter: pain as never,
          painAfterAt: '2026-11-30T20:05:00+01:00',
        }),
      ).rejects.toThrow(`painAfter must be a whole number from 0 to 10, got ${pain}`);
    });

    it.each([
      '2026-11-30T18:05:00',
      '2026-11-30 18:05:00+01:00',
      '2026-11-30',
      '2026-02-30T18:05:00Z',
      '2026-11-30T25:00:00Z',
      'yesterday',
    ])('refuses end time %p without a valid UTC offset', async (endedAt) => {
      const { repository } = await openRepository();
      await expect(repository.create({ ...minimal, endedAt })).rejects.toThrow(
        'endedAt must be an ISO 8601 timestamp with a UTC offset',
      );
    });

    it.each(['2026-11-30T18:05:00-14:00', '2026-11-30T18:05:00+14:30', '2026-11-30T18:05:00-12:30'])(
      'refuses end time %p with an offset outside -12:00 to +14:00',
      async (endedAt) => {
        const { repository } = await openRepository();
        await expect(repository.create({ ...minimal, endedAt })).rejects.toThrow(RunValidationError);
      },
    );

    it.each([
      '2026-11-30T18:05Z',
      '2026-11-30T18:05:00.123-05:00',
      '2026-11-30T18:05:00+14:00',
      '2026-11-30T18:05:00-12:00',
      '2026-11-30T18:05:00+05:45',
    ])(
      'accepts end time %p',
      async (endedAt) => {
        const { repository } = await openRepository();
        await expect(repository.create({ ...minimal, endedAt })).resolves.toMatchObject({ endedAt });
      },
    );

    it('refuses an unknown source', async () => {
      const { repository } = await openRepository();
      await expect(repository.create({ ...minimal, source: 'strava' as never })).rejects.toThrow(
        'source must be "manual" or "health", got "strava"',
      );
    });

    it('refuses a time for the after rating without the rating', async () => {
      const { repository } = await openRepository();
      await expect(
        repository.create({ ...minimal, painAfterAt: '2026-11-30T20:05:00+01:00' }),
      ).rejects.toThrow('painAfterAt must be empty while painAfter is empty');
    });

    it('lists every problem in one error', async () => {
      const { repository } = await openRepository();
      const error = await repository
        .create({ ...minimal, painDuring: 11 as never, distanceKm: -2, durationS: 1.5 })
        .catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(RunValidationError);
      expect((error as RunValidationError).issues.map((issue) => issue.field)).toEqual([
        'distanceKm',
        'durationS',
        'painDuring',
      ]);
    });
  });

  describe('lists', () => {
    it('lists newest first by instant, also when offsets differ', async () => {
      const { repository } = await openRepository();
      // As text, the first sorts after the second, but it is 30 minutes earlier.
      await repository.create({ ...minimal, id: ID_1, endedAt: '2026-11-30T23:00:00+02:00' });
      await repository.create({ ...minimal, id: ID_2, endedAt: '2026-11-30T21:30:00Z' });
      await repository.create({ ...minimal, id: ID_3, endedAt: '2026-11-29T08:00:00+01:00' });

      const ids = (await repository.listAll()).map((run) => run.id);

      expect(ids).toEqual([ID_2, ID_1, ID_3]);
    });

    it('lists runs from the start of a range up to, not including, its end', async () => {
      const { repository } = await openRepository();
      await repository.create({ ...minimal, id: ID_1, endedAt: '2026-11-01T00:00:00Z' });
      await repository.create({ ...minimal, id: ID_2, endedAt: '2026-11-15T12:00:00+01:00' });
      await repository.create({ ...minimal, id: ID_3, endedAt: '2026-12-01T00:00:00Z' });

      const runs = await repository.listBetween(
        new Date('2026-11-01T00:00:00Z'),
        new Date('2026-12-01T00:00:00Z'),
      );

      expect(runs.map((run) => run.id)).toEqual([ID_2, ID_1]);
    });

    it('refuses a range with an invalid date', async () => {
      const { repository } = await openRepository();
      await expect(
        repository.listBetween(new Date('not a date'), new Date('2026-12-01T00:00:00Z')),
      ).rejects.toThrow(RangeError);
    });

    it('lists as pending only runs without an after rating', async () => {
      const { repository } = await openRepository();
      await repository.create({ ...minimal, id: ID_1, painDuring: 3 });
      await repository.create({
        ...minimal,
        id: ID_2,
        painDuring: 3,
        painAfter: 0,
        painAfterAt: '2026-11-30T20:05:00+01:00',
      });
      await repository.create({ ...minimal, id: ID_3, source: 'health' });

      const pending = await repository.listPending();

      expect(pending.map((run) => run.id).sort()).toEqual([ID_1, ID_3]);
      expect(pending.every((run) => run.painAfter === null)).toBe(true);
    });
  });

  describe('update', () => {
    it('changes only the given fields', async () => {
      const { repository } = await openRepository();
      await repository.create({ ...minimal, id: ID_1, painDuring: 5, note: 'keep me' });

      const updated = await repository.update(ID_1, {
        painAfter: 2,
        painAfterAt: '2026-11-30T20:07:00+01:00',
      });

      expect(updated).toMatchObject({ painDuring: 5, painAfter: 2, note: 'keep me' });
      expect(await repository.get(ID_1)).toEqual(updated);
      expect(await repository.listPending()).toEqual([]);
    });

    it('keeps both changes when two updates of the same run overlap in time', async () => {
      const { repository } = await openRepository();
      await repository.create({ ...minimal, id: ID_1, painDuring: 4 });

      await Promise.all([
        repository.update(ID_1, { painAfter: 3, painAfterAt: '2026-11-30T20:05:00+01:00' }),
        repository.update(ID_1, { note: 'sore after hills' }),
      ]);

      expect(await repository.get(ID_1)).toMatchObject({
        painDuring: 4,
        painAfter: 3,
        note: 'sore after hills',
      });
    });

    it('clears the time of the after rating when the rating is cleared', async () => {
      const { repository } = await openRepository();
      await repository.create({
        ...minimal,
        id: ID_1,
        painAfter: 2,
        painAfterAt: '2026-11-30T20:05:00+01:00',
      });

      const updated = await repository.update(ID_1, { painAfter: null });

      expect(updated).toMatchObject({ painAfter: null, painAfterAt: null });
      expect((await repository.listPending()).map((run) => run.id)).toEqual([ID_1]);
    });

    it('does not tell subscribers when the patch is empty', async () => {
      const { repository } = await openRepository();
      const created = await repository.create({ ...minimal, id: ID_1 });
      const listener = jest.fn();
      repository.subscribe(listener);

      expect(await repository.update(ID_1, {})).toEqual(created);
      expect(listener).not.toHaveBeenCalled();
    });

    it('can clear an optional field', async () => {
      const { repository } = await openRepository();
      await repository.create({ ...minimal, id: ID_1, distanceKm: 5 });
      await repository.update(ID_1, { distanceKm: null });
      expect((await repository.get(ID_1))?.distanceKm).toBeNull();
    });

    it('moves the run in time order when the end time changes', async () => {
      const { repository } = await openRepository();
      await repository.create({ ...minimal, id: ID_1, endedAt: '2026-11-30T10:00:00Z' });
      await repository.create({ ...minimal, id: ID_2, endedAt: '2026-11-30T12:00:00Z' });

      await repository.update(ID_1, { endedAt: '2026-11-30T14:00:00+01:00' });

      expect((await repository.listAll()).map((run) => run.id)).toEqual([ID_1, ID_2]);
    });

    it('refuses an invalid change and keeps the stored run', async () => {
      const { repository } = await openRepository();
      const created = await repository.create({ ...minimal, id: ID_1, painDuring: 4 });
      await expect(repository.update(ID_1, { painDuring: 11 as never })).rejects.toThrow(
        RunValidationError,
      );
      expect(await repository.get(ID_1)).toEqual(created);
    });

    it('fails for an unknown id', async () => {
      const { repository } = await openRepository();
      await expect(repository.update(ID_1, { note: 'x' })).rejects.toThrow(RunNotFoundError);
    });
  });

  describe('delete', () => {
    it('removes the run and reports whether it existed', async () => {
      const { repository } = await openRepository();
      await repository.create({ ...minimal, id: ID_1 });

      expect(await repository.delete(ID_1)).toBe(true);
      expect(await repository.get(ID_1)).toBeNull();
      expect(await repository.delete(ID_1)).toBe(false);
    });
  });

  describe('change notification', () => {
    it('tells subscribers after each write that changed data, and not after reads', async () => {
      const { repository } = await openRepository();
      const listener = jest.fn();
      repository.subscribe(listener);

      await repository.create({ ...minimal, id: ID_1 });
      await repository.update(ID_1, { note: 'x' });
      await repository.listAll();
      await repository.delete(ID_1);
      await repository.delete(ID_1);

      expect(listener).toHaveBeenCalledTimes(3);
      expect(repository.changeCount).toBe(3);
    });

    it('does not tell subscribers about a refused write', async () => {
      const { repository } = await openRepository();
      const listener = jest.fn();
      repository.subscribe(listener);

      await repository.create({ ...minimal, painDuring: 11 as never }).catch(() => undefined);

      expect(listener).not.toHaveBeenCalled();
    });

    it('stops telling a subscriber after it unsubscribes', async () => {
      const { repository } = await openRepository();
      const listener = jest.fn();
      const unsubscribe = repository.subscribe(listener);

      unsubscribe();
      await repository.create(minimal);

      expect(listener).not.toHaveBeenCalled();
    });

    it('keeps the write when a subscriber throws', async () => {
      const { repository } = await openRepository();
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
      repository.subscribe(() => {
        throw new Error('listener broke');
      });

      await expect(repository.create({ ...minimal, id: ID_1 })).resolves.toBeDefined();

      expect(await repository.get(ID_1)).not.toBeNull();
      consoleError.mockRestore();
    });
  });

  describe('persistence', () => {
    it('keeps runs after the database is closed and opened again', async () => {
      const dir = mkdtempSync(join(tmpdir(), 'shinlog-'));
      const path = join(dir, 'shinlog.db');
      try {
        const first = await openRepository(openNodeSqliteDatabase(path));
        const created = await first.repository.create({ ...minimal, id: ID_1, painDuring: 6 });
        first.db.close();

        const second = await openRepository(openNodeSqliteDatabase(path));
        expect(await second.repository.get(ID_1)).toEqual(created);
        second.db.close();
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });
});
