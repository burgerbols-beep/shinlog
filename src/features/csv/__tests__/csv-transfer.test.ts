import { RunRepository } from '../../../data/run-repository';
import { migrate } from '../../../data/schema';
import { openNodeSqliteDatabase } from '../../../data/testing/node-sqlite-database';
import type { Run } from '../../../domain/types';
import { parseRunsCsv, runsToCsv } from '../csv';
import { exportRunsCsv, importRunsCsv } from '../csv-transfer';

const ID1 = '11111111-1111-4111-8111-111111111111';
const ID2 = '22222222-2222-4222-8222-222222222222';
const ID3 = '33333333-3333-4333-8333-333333333333';
const ID4 = '44444444-4444-4444-8444-444444444444';

async function openRepository() {
  const db = openNodeSqliteDatabase();
  await migrate(db);
  let next = 100;
  return new RunRepository(db, () => `00000000-0000-4000-8000-${String(next++).padStart(12, '0')}`);
}

const full: Run = {
  id: ID1,
  endedAt: '2026-11-30T18:05:00+01:00',
  distanceKm: 5.25,
  durationS: 1800,
  painDuring: 10,
  painAfter: 0,
  painAfterAt: '2026-11-30T20:10:00Z',
  source: 'health',
  healthId: ID4,
  note: 'felt fine',
};
const empty: Run = {
  id: ID2,
  endedAt: '2026-11-29T07:00:00-05:00',
  distanceKm: null,
  durationS: null,
  painDuring: null,
  painAfter: null,
  painAfterAt: null,
  source: 'manual',
  healthId: null,
  note: null,
};
const zeroes: Run = {
  ...empty,
  id: ID3,
  endedAt: '2026-11-28T07:00:00Z',
  distanceKm: 0,
  durationS: 0,
  painDuring: 0,
  painAfter: 10,
  painAfterAt: '2026-11-28T09:00:00Z',
};

async function seed(repository: RunRepository, runs: Run[]) {
  for (const run of runs) await repository.create(run);
}

function expectOk(result: Awaited<ReturnType<typeof importRunsCsv>>) {
  if (!result.ok) throw new Error(`import failed: ${JSON.stringify(result.errors)}`);
  return result;
}

describe('exportRunsCsv', () => {
  it('writes all runs oldest first', async () => {
    const repository = await openRepository();
    await seed(repository, [full, empty, zeroes]);
    expect(await exportRunsCsv(repository)).toBe(runsToCsv([zeroes, empty, full]));
  });

  it('writes only the header for an empty database', async () => {
    expect(await exportRunsCsv(await openRepository())).toBe(runsToCsv([]));
  });
});

describe('round trip', () => {
  it('gives an empty repository runs identical to the source', async () => {
    const source = await openRepository();
    await seed(source, [full, empty, zeroes]);
    const target = await openRepository();

    const result = await importRunsCsv(target, await exportRunsCsv(source));

    expect(result).toEqual({ ok: true, added: 3, updated: 0 });
    expect(await target.listAll()).toEqual(await source.listAll());
  });

  it('keeps a note with a comma, quotes and line breaks', async () => {
    const note = 'a, b "quoted"\r\nsecond\nthird,';
    const source = await openRepository();
    await seed(source, [{ ...empty, note }]);
    const target = await openRepository();

    expectOk(await importRunsCsv(target, await exportRunsCsv(source)));

    expect((await target.get(ID2))?.note).toBe(note);
  });
});

describe('importing twice', () => {
  it('adds nothing the second time and reports every row as updated', async () => {
    const source = await openRepository();
    await seed(source, [full, empty, zeroes]);
    const csv = await exportRunsCsv(source);
    const target = await openRepository();

    expect(await importRunsCsv(target, csv)).toEqual({ ok: true, added: 3, updated: 0 });
    const afterFirst = await target.listAll();
    expect(await importRunsCsv(target, csv)).toEqual({ ok: true, added: 0, updated: 3 });
    expect(await target.listAll()).toEqual(afterFirst);
  });
});

describe('updating existing runs', () => {
  it('sets every field from the file', async () => {
    const repository = await openRepository();
    await seed(repository, [full]);
    const changed: Run = {
      id: ID1,
      endedAt: '2026-12-01T08:00:00Z',
      distanceKm: 1,
      durationS: 60,
      painDuring: 5,
      painAfter: 6,
      painAfterAt: '2026-12-01T10:00:00Z',
      source: 'manual',
      healthId: ID3,
      note: 'new',
    };
    expect(expectOk(await importRunsCsv(repository, runsToCsv([changed])))).toMatchObject({
      added: 0,
      updated: 1,
    });
    expect(await repository.get(ID1)).toEqual(changed);
  });

  it('sets fields back to empty, including painAfterAt with painAfter', async () => {
    const repository = await openRepository();
    await seed(repository, [full]);
    const cleared: Run = { ...empty, id: ID1 };
    expectOk(await importRunsCsv(repository, runsToCsv([cleared])));
    expect(await repository.get(ID1)).toEqual(cleared);
  });

  it('clears painAfter and painAfterAt together', async () => {
    const repository = await openRepository();
    await seed(repository, [full]);
    const csv = runsToCsv([{ ...full, painAfter: null, painAfterAt: null }]);
    expectOk(await importRunsCsv(repository, csv));
    expect(await repository.get(ID1)).toMatchObject({ painAfter: null, painAfterAt: null });
  });
});

describe('invalid files', () => {
  it('writes nothing and reports row and reason', async () => {
    const repository = await openRepository();
    await seed(repository, [full, empty]);
    const before = await repository.listAll();
    const csv = runsToCsv([
      { ...full, note: 'changed', distanceKm: 99 }, // valid update of an existing id
      zeroes, // valid new run
    ]).concat(`${ID4},not-a-time,,,,,,manual,,\r\n`);

    const result = await importRunsCsv(repository, csv);

    expect(result).toEqual({
      ok: false,
      errors: [{ row: 4, reason: 'ended_at must be an ISO 8601 timestamp with UTC offset' }],
    });
    expect(await repository.listAll()).toEqual(before);
  });

  it('writes nothing for a bad header', async () => {
    const repository = await openRepository();
    await seed(repository, [full]);
    const before = await repository.listAll();
    const result = await importRunsCsv(repository, 'a,b\r\n1,2\r\n');
    expect(result.ok).toBe(false);
    expect(await repository.listAll()).toEqual(before);
  });
});

describe('empty files', () => {
  it.each([
    ['header only', runsToCsv([])],
    ['empty', ''],
  ])('changes nothing for a %s file', async (_name, text) => {
    const repository = await openRepository();
    await seed(repository, [full]);
    const before = await repository.listAll();
    expect(await importRunsCsv(repository, text)).toEqual({ ok: true, added: 0, updated: 0 });
    expect(await repository.listAll()).toEqual(before);
  });
});

describe('accepted by the parser means accepted by the repository', () => {
  const header = runsToCsv([]);
  const base = { ...empty, source: 'manual' } as const;
  const cases: [string, Run][] = [
    ['timestamp without seconds', { ...base, endedAt: '2026-11-30T18:05+01:00' }],
    ['Z offset', { ...base, endedAt: '2026-11-30T18:05:00Z' }],
    ['+14:00 offset', { ...base, endedAt: '2026-11-30T18:05:00+14:00' }],
    ['-12:00 offset', { ...base, endedAt: '2026-11-30T18:05:00-12:00' }],
    ['milliseconds', { ...base, endedAt: '2026-11-30T18:05:00.123Z' }],
    ['leap day', { ...base, endedAt: '2024-02-29T23:59:59Z' }],
    ['distance 0', { ...base, distanceKm: 0 }],
    ['duration 0', { ...base, durationS: 0 }],
    [
      'pain_after_at without seconds',
      { ...base, painAfter: 3, painAfterAt: '2026-11-30T20:05+01:00' },
    ],
  ];

  it.each(cases)('%s', async (_name, run) => {
    const csv = runsToCsv([run]);
    expect(parseRunsCsv(csv).ok).toBe(true);
    const repository = await openRepository();
    expect(await importRunsCsv(repository, csv)).toEqual({ ok: true, added: 1, updated: 0 });
    expect(await repository.listAll()).toEqual([run]);
  });

  it('a file the parser rejects is not imported', async () => {
    const repository = await openRepository();
    const csv = `${header}${ID2},2026-11-30T18:05:00+14:30,,,,,,manual,,\r\n`;
    expect((await importRunsCsv(repository, csv)).ok).toBe(false);
    expect(await repository.listAll()).toEqual([]);
  });

  it('updates the run when the file has its id in upper case', async () => {
    const repository = await openRepository();
    const csv = runsToCsv([{ ...empty, id: ID2.replace(/2/g, 'A'), note: 'changed' }]);
    const stored: Run = { ...empty, id: ID2.replace(/2/g, 'a'), note: 'changed' };
    await seed(repository, [{ ...empty, id: stored.id }]);

    expect(expectOk(await importRunsCsv(repository, csv))).toEqual({ ok: true, added: 0, updated: 1 });
    expect(await repository.get(stored.id)).toEqual(stored);
    expect(await repository.listAll()).toEqual([stored]);
  });
});
