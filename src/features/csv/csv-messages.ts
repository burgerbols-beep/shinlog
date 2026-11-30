import type { ImportResult } from './csv-transfer';

/** Two digits, so 3 becomes "03". */
function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** File name for an export, from the local date: shinlog-2026-11-30.csv. */
export function exportFileName(date: Date): string {
  return `shinlog-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.csv`;
}

export type ImportMessage = {
  tone: 'success' | 'error';
  /** The headline, also announced to VoiceOver. */
  title: string;
  /** One "Row N: reason" line per faulty row. Empty on success. */
  lines: string[];
};

function runs(count: number): string {
  return count === 1 ? '1 run' : `${count} runs`;
}

export function describeImport(result: ImportResult): ImportMessage {
  if (result.ok) {
    return {
      tone: 'success',
      title: `Imported: ${runs(result.added)} added, ${runs(result.updated)} updated.`,
      lines: [],
    };
  }
  return {
    tone: 'error',
    title: 'Nothing was imported',
    lines: result.errors.map(({ row, reason }) => `Row ${row}: ${reason}`),
  };
}

/** A plain sentence for an error thrown while exporting or importing. */
export function describeFailure(action: string, error: unknown): string {
  const detail = error instanceof Error && error.message ? error.message : String(error);
  return `${action} failed: ${detail}`;
}
