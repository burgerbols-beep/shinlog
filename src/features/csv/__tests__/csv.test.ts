import type { Run } from '../../../domain/types';
import { parseRunsCsv, runsToCsv } from '../csv';

const HEADER =
  'id,ended_at,distance_km,duration_s,pain_during,pain_after,pain_after_at,source,health_id,note';
const ID1 = '11111111-1111-4111-8111-111111111111';
const ID2 = '22222222-2222-4222-8222-222222222222';
const ID3 = '33333333-3333-4333-8333-333333333333';
const TS = '2026-11-30T18:05:00+01:00';

const full: Run = {
  id: ID1,
  endedAt: TS,
  distanceKm: 5.25,
  durationS: 1800,
  painDuring: 10,
  painAfter: 0,
  painAfterAt: '2026-11-30T20:10:00Z',
  source: 'health',
  healthId: ID3,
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
  distanceKm: 0,
  durationS: 0,
  painDuring: 0,
  painAfter: 10,
};

/** A valid data row with some columns replaced, by column name. */
function row(overrides: Record<string, string> = {}): string {
  const base: Record<string, string> = {
    id: ID1,
    ended_at: TS,
    distance_km: '5.2',
    duration_s: '1800',
    pain_during: '3',
    pain_after: '4',
    pain_after_at: TS,
    source: 'manual',
    health_id: ID3,
    note: 'ok',
    ...overrides,
  };
  return HEADER.split(',')
    .map((c) => base[c])
    .join(',');
}

const file = (...rows: string[]) => [HEADER, ...rows].join('\r\n') + '\r\n';

describe('runsToCsv', () => {
  it('writes the PRD header and CRLF line endings', () => {
    expect(runsToCsv([])).toBe(`${HEADER}\r\n`);
  });

  it('writes null as an empty field and uses a decimal point', () => {
    expect(runsToCsv([empty, full])).toBe(
      `${HEADER}\r\n` +
        `${ID2},2026-11-29T07:00:00-05:00,,,,,,manual,,\r\n` +
        `${ID1},${TS},5.25,1800,10,0,2026-11-30T20:10:00Z,health,${ID3},felt fine\r\n`,
    );
  });

  it('quotes fields with a comma, quote or line break and doubles quotes', () => {
    const csv = runsToCsv([{ ...empty, note: 'a,b "c"\nd' }]);
    expect(csv).toContain(',manual,,"a,b ""c""\nd"\r\n');
  });
});

describe('round trip', () => {
  it('returns runs equal to the input', () => {
    const runs = [full, empty, zeroes];
    expect(parseRunsCsv(runsToCsv(runs))).toEqual({ ok: true, runs });
  });

  it('gives an identical file on export, import, export', () => {
    const first = runsToCsv([full, empty, zeroes]);
    const parsed = parseRunsCsv(first);
    if (!parsed.ok) throw new Error('expected ok');
    expect(runsToCsv(parsed.runs)).toBe(first);
  });

  it.each([
    ['comma', 'a, b'],
    ['quotes', 'she said "hi" and ""left""'],
    ['LF', 'line1\nline2\n'],
    ['CRLF', 'line1\r\nline2\r\n'],
    ['everything', 'a,"b"\r\nc\nd,\r\n"'],
    ['leading and trailing spaces', '  padded  '],
  ])('keeps a note with %s unchanged', (_name, note) => {
    const runs = [{ ...full, note }, empty];
    expect(parseRunsCsv(runsToCsv(runs))).toEqual({ ok: true, runs });
  });
});

describe('input formats', () => {
  const expected = { ok: true, runs: [full] };
  const line = runsToCsv([full]).split('\r\n')[1];

  it.each([
    ['CRLF with trailing newline', `${HEADER}\r\n${line}\r\n`],
    ['LF with trailing newline', `${HEADER}\n${line}\n`],
    ['no trailing newline', `${HEADER}\r\n${line}`],
    ['UTF-8 BOM', `﻿${HEADER}\r\n${line}\r\n`],
    ['mixed line endings', `${HEADER}\n${line}\r\n`],
    ['blank lines at the end', `${HEADER}\r\n${line}\r\n\r\n\n`],
  ])('accepts %s', (_name, text) => {
    expect(parseRunsCsv(text)).toEqual(expected);
  });

  it('accepts a header-only file, with or without newline', () => {
    expect(parseRunsCsv(HEADER)).toEqual({ ok: true, runs: [] });
    expect(parseRunsCsv(`${HEADER}\n`)).toEqual({ ok: true, runs: [] });
    expect(parseRunsCsv(`﻿${HEADER}\r\n`)).toEqual({ ok: true, runs: [] });
  });

  it('accepts empty input', () => {
    expect(parseRunsCsv('')).toEqual({ ok: true, runs: [] });
    expect(parseRunsCsv('﻿')).toEqual({ ok: true, runs: [] });
  });

  it('turns an empty note into null and keeps a quoted empty note as null', () => {
    const r1 = parseRunsCsv(file(row({ note: '' })));
    const r2 = parseRunsCsv(file(row({ note: '""' })));
    expect(r1.ok && r1.runs[0].note).toBeNull();
    expect(r2.ok && r2.runs[0].note).toBeNull();
  });
});

describe('header', () => {
  it.each([
    ['wrong column name', HEADER.replace('note', 'notes')],
    ['wrong order', HEADER.replace('id,ended_at', 'ended_at,id')],
    ['missing column', HEADER.replace(',note', '')],
    ['extra column', `${HEADER},extra`],
    ['different case', HEADER.toUpperCase()],
    ['padded', ` ${HEADER}`],
  ])('rejects %s on row 1', (_name, header) => {
    const result = parseRunsCsv(`${header}\r\n${row()}\r\n`);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].row).toBe(1);
    expect(result.errors[0].reason).toMatch(/header/i);
  });

  it('rejects a non-CSV first line', () => {
    expect(parseRunsCsv('hello')).toMatchObject({
      ok: false,
      errors: [{ row: 1 }],
    });
  });
});

describe('row validation', () => {
  // [description, column overrides, row-level reason expected]
  it.each([
    ['id missing', { id: '' }, 'id is required'],
    ['id not a UUID', { id: 'abc' }, 'id must be a UUID'],
    ['id with a trailing space', { id: `${ID1} ` }, 'id must be a UUID'],
    ['ended_at missing', { ended_at: '' }, 'ended_at is required'],
    ['ended_at without offset', { ended_at: '2026-11-30T18:05:00' }, 'ended_at must be'],
    ['ended_at date only', { ended_at: '2026-11-30' }, 'ended_at must be'],
    ['ended_at not a real date', { ended_at: '2026-02-30T10:00:00Z' }, 'ended_at must be'],
    ['ended_at month 13', { ended_at: '2026-13-01T10:00:00Z' }, 'ended_at must be'],
    ['ended_at hour 24', { ended_at: '2026-11-30T24:00:00Z' }, 'ended_at must be'],
    ['ended_at minute 60', { ended_at: '2026-11-30T10:60:00Z' }, 'ended_at must be'],
    ['ended_at offset hour 24', { ended_at: '2026-11-30T10:00:00+24:00' }, 'ended_at must be'],
    ['ended_at offset without colon', { ended_at: '2026-11-30T10:00:00+0100' }, 'ended_at must be'],
    ['ended_at space instead of T', { ended_at: '2026-11-30 10:00:00Z' }, 'ended_at must be'],
    ['ended_at padded', { ended_at: ` ${TS}` }, 'ended_at must be'],
    ['distance_km comma decimal', { distance_km: '"5,2"' }, 'distance_km must be'],
    ['distance_km text', { distance_km: 'abc' }, 'distance_km must be'],
    ['distance_km negative', { distance_km: '-1' }, 'distance_km must be'],
    ['distance_km Infinity', { distance_km: 'Infinity' }, 'distance_km must be'],
    ['distance_km NaN', { distance_km: 'NaN' }, 'distance_km must be'],
    ['distance_km exponent', { distance_km: '1e3' }, 'distance_km must be'],
    ['distance_km leading point', { distance_km: '.5' }, 'distance_km must be'],
    ['distance_km trailing point', { distance_km: '5.' }, 'distance_km must be'],
    ['distance_km too large', { distance_km: '1'.repeat(400) }, 'distance_km must be'],
    ['distance_km padded', { distance_km: ' 5' }, 'distance_km must be'],
    ['duration_s decimal', { duration_s: '1.5' }, 'duration_s must be'],
    ['duration_s negative', { duration_s: '-1' }, 'duration_s must be'],
    ['duration_s text', { duration_s: 'x' }, 'duration_s must be'],
    ['duration_s too large', { duration_s: '9007199254740993' }, 'duration_s must be'],
    ['duration_s padded', { duration_s: '10 ' }, 'duration_s must be'],
    ['pain_during 3.5', { pain_during: '3.5' }, 'pain_during must be a whole number from 0 to 10'],
    ['pain_during 11', { pain_during: '11' }, 'pain_during must be a whole number from 0 to 10'],
    ['pain_during -1', { pain_during: '-1' }, 'pain_during must be a whole number from 0 to 10'],
    [
      'pain_during padded',
      { pain_during: ' 4' },
      'pain_during must be a whole number from 0 to 10',
    ],
    [
      'pain_during leading zero',
      { pain_during: '04' },
      'pain_during must be a whole number from 0 to 10',
    ],
    ['pain_after 3.5', { pain_after: '3.5' }, 'pain_after must be a whole number from 0 to 10'],
    ['pain_after 11', { pain_after: '11' }, 'pain_after must be a whole number from 0 to 10'],
    ['pain_after padded', { pain_after: '4 ' }, 'pain_after must be a whole number from 0 to 10'],
    [
      'pain_after_at without offset',
      { pain_after_at: '2026-11-30T18:05:00' },
      'pain_after_at must be',
    ],
    ['source empty', { source: '' }, 'source must be manual or health'],
    ['source other', { source: 'import' }, 'source must be manual or health'],
    ['source wrong case', { source: 'Manual' }, 'source must be manual or health'],
    ['health_id not a UUID', { health_id: '123' }, 'health_id must be a UUID'],
  ])('rejects %s', (_name, overrides, reason) => {
    const result = parseRunsCsv(file(row(overrides)));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].row).toBe(2);
    expect(result.errors[0].reason).toContain(reason);
  });

  it.each([
    ['distance_km', '0', 0],
    ['distance_km', '5', 5],
    ['distance_km', '5.25', 5.25],
    ['distance_km', '', null],
    ['duration_s', '0', 0],
    ['duration_s', '3600', 3600],
    ['pain_during', '0', 0],
    ['pain_during', '10', 10],
    ['pain_after', '7', 7],
    ['pain_after', '', null],
  ])('accepts %s = "%s"', (column, value, expected) => {
    // pain_after_at must be empty while pain_after is, so clear it with pain_after.
    const extra: Record<string, string> =
      column === 'pain_after' && value === '' ? { pain_after_at: '' } : {};
    const result = parseRunsCsv(file(row({ [column]: value, ...extra })));
    const key = {
      distance_km: 'distanceKm',
      duration_s: 'durationS',
      pain_during: 'painDuring',
      pain_after: 'painAfter',
    }[column] as keyof Run;
    expect(result.ok && result.runs[0][key]).toBe(expected);
  });

  it.each([
    '2026-11-30T18:05:00Z',
    '2026-11-30T18:05:00+01:00',
    '2026-11-30T18:05:00-05:30',
    '2026-11-30T18:05:00.123Z',
    '2024-02-29T00:00:00Z',
  ])('accepts timestamp %s and keeps it as written', (ts) => {
    const result = parseRunsCsv(file(row({ ended_at: ts, pain_after_at: ts })));
    expect(result.ok && result.runs[0].endedAt).toBe(ts);
    expect(result.ok && result.runs[0].painAfterAt).toBe(ts);
  });

  it.each([
    ['without seconds', '2026-11-30T18:05+01:00'],
    ['offset +14:00', '2026-11-30T18:05:00+14:00'],
    ['offset -12:00', '2026-11-30T18:05:00-12:00'],
  ])('accepts a timestamp %s, the same as the data layer', (_name, ts) => {
    const result = parseRunsCsv(file(row({ ended_at: ts, pain_after_at: ts })));
    expect(result.ok && result.runs[0].endedAt).toBe(ts);
  });

  it.each([
    ['offset +14:30', '2026-11-30T18:05:00+14:30'],
    ['offset -12:30', '2026-11-30T18:05:00-12:30'],
    ['four fraction digits', '2026-11-30T18:05:00.1234Z'],
  ])('rejects a timestamp with %s, the same as the data layer', (_name, ts) => {
    expect(parseRunsCsv(file(row({ ended_at: ts }))).ok).toBe(false);
    expect(parseRunsCsv(file(row({ pain_after_at: ts }))).ok).toBe(false);
  });

  it('rejects pain_after_at while pain_after is empty, naming the column', () => {
    expect(parseRunsCsv(file(row({ pain_after: '' })))).toEqual({
      ok: false,
      errors: [{ row: 2, reason: 'pain_after_at must be empty while pain_after is empty' }],
    });
    expect(parseRunsCsv(file(row({ pain_after: '', pain_after_at: '' }))).ok).toBe(true);
  });

  it('accepts an id in upper case and stores it in lower case', () => {
    const id = ID1.replace(/1/g, 'A');
    const result = parseRunsCsv(file(row({ id })));
    expect(result.ok && result.runs[0].id).toBe(id.toLowerCase());
  });

  it('keeps health_id as written', () => {
    const healthId = ID1.replace(/1/g, 'A');
    const result = parseRunsCsv(file(row({ health_id: healthId })));
    expect(result.ok && result.runs[0].healthId).toBe(healthId);
  });

  it('rejects a row with too few or too many fields', () => {
    const result = parseRunsCsv(`${HEADER}\r\n${row()},extra\r\n${ID1},${TS}\r\n`);
    expect(result).toEqual({
      ok: false,
      errors: [
        { row: 2, reason: 'Expected 10 fields but found 11' },
        { row: 3, reason: 'Expected 10 fields but found 2' },
      ],
    });
  });

  it('rejects a blank line between rows', () => {
    const result = parseRunsCsv(`${HEADER}\r\n${row()}\r\n\r\n${row({ id: ID2 })}\r\n`);
    expect(result).toEqual({
      ok: false,
      errors: [{ row: 3, reason: 'Expected 10 fields but found 1' }],
    });
  });

  it('rejects a duplicate id on the later row only', () => {
    const result = parseRunsCsv(file(row(), row({ id: ID2 }), row()));
    expect(result).toEqual({
      ok: false,
      errors: [{ row: 4, reason: `id ${ID1} appears more than once in the file` }],
    });
  });

  it('reports one entry per faulty row, with the reasons joined by "; "', () => {
    const result = parseRunsCsv(file(row({ pain_during: '11', duration_s: '-1', source: 'x' })));
    expect(result).toEqual({
      ok: false,
      errors: [
        {
          row: 2,
          reason:
            'duration_s must be a non-negative whole number; ' +
            'pain_during must be a whole number from 0 to 10; ' +
            'source must be manual or health',
        },
      ],
    });
  });
});

describe('all-or-nothing', () => {
  it('returns every faulty row and no runs when one row is invalid among valid ones', () => {
    const result = parseRunsCsv(
      file(row(), row({ id: ID2, pain_after: '12' }), row({ id: ID3 }), row({ id: 'bad' })),
    );
    expect(result).toEqual({
      ok: false,
      errors: [
        { row: 3, reason: 'pain_after must be a whole number from 0 to 10' },
        { row: 5, reason: 'id must be a UUID' },
      ],
    });
  });

  it('counts rows as records, not lines, after a multi-line quoted note', () => {
    const multi = row({ note: '"one\r\ntwo\nthree"' });
    const result = parseRunsCsv(file(multi, row({ id: ID2, source: 'nope' })));
    expect(result).toEqual({
      ok: false,
      errors: [{ row: 3, reason: 'source must be manual or health' }],
    });
  });
});

describe('malformed CSV', () => {
  it('reports an unterminated quote on the row where the field started', () => {
    const result = parseRunsCsv(`${HEADER}\r\n${row()}\r\n${row({ note: '"never closed' })}\r\n`);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].row).toBe(3);
    expect(result.errors[0].reason).toMatch(/unterminated quote/i);
  });

  it('reports text after a closing quote', () => {
    const result = parseRunsCsv(`${HEADER}\r\n${row({ note: '"closed"junk' })}\r\n`);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].row).toBe(2);
    expect(result.errors[0].reason).toMatch(/after a closing quote/i);
  });

  it('reports a quote in the middle of an unquoted field', () => {
    const result = parseRunsCsv(`${HEADER}\r\n${row({ note: 'a"b' })}\r\n`);
    expect(result).toMatchObject({ ok: false, errors: [{ row: 2 }] });
  });
});
