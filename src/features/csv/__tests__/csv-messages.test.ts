import { describeFailure, describeImport, exportFileName } from '../csv-messages';

describe('exportFileName', () => {
  it('uses the local date parts, padded', () => {
    expect(exportFileName(new Date(2026, 10, 30, 23, 59))).toBe('shinlog-2026-11-30.csv');
    expect(exportFileName(new Date(2027, 0, 5, 0, 5))).toBe('shinlog-2027-01-05.csv');
  });
});

describe('describeImport', () => {
  it('reports added and updated counts', () => {
    expect(describeImport({ ok: true, added: 1, updated: 2 })).toEqual({
      tone: 'success',
      title: 'Imported: 1 run added, 2 runs updated.',
      lines: [],
    });
    expect(describeImport({ ok: true, added: 0, updated: 0 }).title).toBe(
      'Imported: 0 runs added, 0 runs updated.',
    );
  });

  it('lists every faulty row', () => {
    const errors = Array.from({ length: 50 }, (_, i) => ({ row: i + 2, reason: 'bad' }));
    const message = describeImport({ ok: false, errors });
    expect(message.tone).toBe('error');
    expect(message.title).toBe('Nothing was imported');
    expect(message.lines).toHaveLength(50);
    expect(message.lines[0]).toBe('Row 2: bad');
  });
});

describe('describeFailure', () => {
  it('uses the error message or the value as text', () => {
    expect(describeFailure('Import', new Error('no access'))).toBe('Import failed: no access');
    expect(describeFailure('Export', 'boom')).toBe('Export failed: boom');
  });
});
