/**
 * The part of a SQLite connection the data layer uses.
 *
 * expo-sqlite's `SQLiteDatabase` satisfies this interface on the phone. Tests use an
 * implementation backed by Node's built-in SQLite, so the data layer runs in Jest
 * without native modules.
 */

export type SqlValue = string | number | null;

export type SqlDatabase = {
  /** Runs one or more statements without parameters. */
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: SqlValue[]): Promise<{ changes: number }>;
  getFirstAsync<T>(sql: string, params: SqlValue[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params: SqlValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
};
