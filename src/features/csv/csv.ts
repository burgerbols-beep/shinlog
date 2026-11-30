import { RunValidationError, parseTimestampWithOffset, validateRun } from '../../data/validation';
import type { PainRating, Run, RunSource } from '../../domain/types';

/** Columns in PRD.md section 4.1 order. */
const COLUMNS = [
  'id',
  'ended_at',
  'distance_km',
  'duration_s',
  'pain_during',
  'pain_after',
  'pain_after_at',
  'source',
  'health_id',
  'note',
] as const;

/** CRLF, as RFC 4180 specifies. Every record, including the last, ends with it. */
const EOL = '\r\n';

export type CsvRowError = {
  /** Record number in the file. The header is row 1, so the first data row is 2. */
  row: number;
  reason: string;
};

export type ParseResult = { ok: true; runs: Run[] } | { ok: false; errors: CsvRowError[] };

// ---------------------------------------------------------------------------------------------
// Writing

function field(value: string | number | null): string {
  if (value === null) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function runsToCsv(runs: readonly Run[]): string {
  const lines = [COLUMNS.join(',')];
  for (const r of runs) {
    lines.push(
      [
        r.id,
        r.endedAt,
        r.distanceKm,
        r.durationS,
        r.painDuring,
        r.painAfter,
        r.painAfterAt,
        r.source,
        r.healthId,
        r.note,
      ]
        .map(field)
        .join(','),
    );
  }
  return lines.join(EOL) + EOL;
}

// ---------------------------------------------------------------------------------------------
// Reading

class CsvSyntaxError extends Error {
  constructor(
    readonly row: number,
    message: string,
  ) {
    super(message);
  }
}

/** Splits text into records of fields. Throws CsvSyntaxError on malformed quoting. */
function tokenize(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let value = '';
  let quoted = false; // the current field was opened with a quote
  let inQuotes = false;
  let afterQuote = false; // just closed a quoted field
  const row = () => records.length + 1;

  const endField = () => {
    record.push(value);
    value = '';
    quoted = false;
    afterQuote = false;
  };
  const endRecord = () => {
    endField();
    records.push(record);
    record = [];
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c !== '"') {
        value += c;
      } else if (text[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        inQuotes = false;
        afterQuote = true;
      }
    } else if (c === ',') {
      endField();
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      endRecord();
    } else if (afterQuote) {
      throw new CsvSyntaxError(row(), 'Unexpected text after a closing quote');
    } else if (c === '"') {
      if (value !== '' || quoted) throw new CsvSyntaxError(row(), 'Unexpected quote in a field');
      inQuotes = quoted = true;
    } else {
      value += c;
    }
  }
  if (inQuotes) throw new CsvSyntaxError(row(), 'Unterminated quote');
  // A final record without a trailing line break; nothing pending after a trailing break.
  if (record.length > 0 || value !== '' || quoted) endRecord();
  return records;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WHOLE = /^(0|[1-9]\d*)$/;
// No exponent, no leading or trailing point.
const DECIMAL = /^(0|[1-9]\d*)(\.\d+)?$/;
const PAIN = /^(0|[1-9]|10)$/;

const COLUMN_FOR: Record<keyof Run, string> = {
  id: 'id',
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

/** Validates one record. Returns the run, or every fault found in it. */
function parseRow(cells: string[]): { run: Run } | { faults: string[] } {
  const [id, endedAt, distance, duration, during, after, afterAt, source, healthId, note] = cells;
  const faults: string[] = [];
  const text = (v: string) => (v === '' ? null : v);

  if (id === '') faults.push('id is required');
  else if (!UUID.test(id)) faults.push('id must be a UUID');
  if (endedAt === '') faults.push('ended_at is required');
  else if (parseTimestampWithOffset(endedAt) === null) {
    faults.push('ended_at must be an ISO 8601 timestamp with UTC offset');
  }
  // The patterns allow any number of digits, so also stop numbers too large to store exactly.
  if (distance !== '' && !(DECIMAL.test(distance) && Number.isFinite(Number(distance)))) {
    faults.push('distance_km must be a non-negative decimal number with a point');
  }
  if (duration !== '' && !(WHOLE.test(duration) && Number.isSafeInteger(Number(duration)))) {
    faults.push('duration_s must be a non-negative whole number');
  }
  if (during !== '' && !PAIN.test(during)) {
    faults.push('pain_during must be a whole number from 0 to 10');
  }
  if (after !== '' && !PAIN.test(after)) {
    faults.push('pain_after must be a whole number from 0 to 10');
  }
  if (afterAt !== '') {
    if (parseTimestampWithOffset(afterAt) === null) {
      faults.push('pain_after_at must be an ISO 8601 timestamp with UTC offset');
    } else if (after === '') {
      faults.push('pain_after_at must be empty while pain_after is empty');
    }
  }
  if (source !== 'manual' && source !== 'health') faults.push('source must be manual or health');
  if (healthId !== '' && !UUID.test(healthId)) faults.push('health_id must be a UUID');
  if (faults.length > 0) return { faults };

  const run: Run = {
    // The app stores ids in lower case and looks them up exactly. A spreadsheet can change
    // the case, and the row must still update its run, not become a second one.
    id: id.toLowerCase(),
    endedAt,
    distanceKm: distance === '' ? null : Number(distance),
    durationS: duration === '' ? null : Number(duration),
    painDuring: during === '' ? null : (Number(during) as PainRating),
    painAfter: after === '' ? null : (Number(after) as PainRating),
    painAfterAt: text(afterAt),
    source: source as RunSource,
    healthId: text(healthId),
    note: text(note),
  };
  // Safety net: the repository applies this same check on every write, so a row that
  // passes the column checks above but fails here must not reach the import.
  try {
    validateRun(run);
  } catch (e) {
    if (!(e instanceof RunValidationError)) throw e;
    return { faults: e.issues.map((i) => `${COLUMN_FOR[i.field]} ${i.message}`) };
  }
  return { run };
}

export function parseRunsCsv(text: string): ParseResult {
  let records: string[][];
  try {
    records = tokenize(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch (e) {
    if (e instanceof CsvSyntaxError)
      return { ok: false, errors: [{ row: e.row, reason: e.message }] };
    throw e;
  }
  // Editors often leave blank lines at the end of a file.
  while (records.length > 0 && records[records.length - 1].join('') === '') records.pop();
  if (records.length === 0) return { ok: true, runs: [] };

  if (records[0].join(',') !== COLUMNS.join(',') || records[0].length !== COLUMNS.length) {
    return {
      ok: false,
      errors: [{ row: 1, reason: `Header must be exactly: ${COLUMNS.join(',')}` }],
    };
  }

  const runs: Run[] = [];
  const errors: CsvRowError[] = [];
  const seen = new Set<string>();
  records.slice(1).forEach((cells, index) => {
    const row = index + 2;
    if (cells.length !== COLUMNS.length) {
      errors.push({
        row,
        reason: `Expected ${COLUMNS.length} fields but found ${cells.length}`,
      });
      return;
    }
    const result = parseRow(cells);
    if ('faults' in result) {
      errors.push({ row, reason: result.faults.join('; ') });
      return;
    }
    const key = result.run.id;
    if (seen.has(key)) {
      errors.push({
        row,
        reason: `id ${result.run.id} appears more than once in the file`,
      });
      return;
    }
    seen.add(key);
    runs.push(result.run);
  });
  return errors.length > 0 ? { ok: false, errors } : { ok: true, runs };
}
