import type { RunRepository } from '../../data/run-repository';
import { parseRunsCsv, runsToCsv, type CsvRowError } from './csv';

export type ImportResult =
  | { ok: true; added: number; updated: number }
  | { ok: false; errors: CsvRowError[] };

/** All runs as CSV text, oldest first, ties broken by id. */
export async function exportRunsCsv(repository: RunRepository): Promise<string> {
  // listAll is newest first (then id descending); reversing gives oldest first, id ascending.
  const runs = await repository.listAll();
  return runsToCsv(runs.reverse());
}

/**
 * Imports CSV text: a row whose id exists updates that run with every field from the
 * file, other rows are created with the id from the file.
 *
 * The whole file is validated before anything is written, so an invalid file changes
 * nothing. Known limit: the repository has no public transaction, so each run is written
 * on its own. A database error halfway through the writes leaves the rows before it
 * imported and the rest not. Validation already ran on every row, so this takes a
 * storage failure, not bad data.
 */
export async function importRunsCsv(repository: RunRepository, text: string): Promise<ImportResult> {
  const parsed = parseRunsCsv(text);
  if (!parsed.ok) return parsed;

  let added = 0;
  let updated = 0;
  for (const { id, ...fields } of parsed.runs) {
    // update() takes every field explicitly, so painAfterAt is not cleared behind our back.
    if (await repository.get(id)) {
      await repository.update(id, fields);
      updated++;
    } else {
      await repository.create({ id, ...fields });
      added++;
    }
  }
  return { ok: true, added, updated };
}
