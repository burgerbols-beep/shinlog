/// <reference types="node" />
/**
 * `SqlDatabase` backed by Node's built-in SQLite, for tests only. It runs the same SQL
 * as the phone, so the tests check the real schema and queries. The app never imports
 * this file.
 */
import { DatabaseSync } from 'node:sqlite';

import type { SqlDatabase, SqlValue } from '../sql-database';

export type NodeSqliteDatabase = SqlDatabase & { close(): void };

/** Opens a database file, or an in-memory database when `path` is ':memory:'. */
export function openNodeSqliteDatabase(path = ':memory:'): NodeSqliteDatabase {
  const db = new DatabaseSync(path);

  // Rows from node:sqlite have a null prototype. Copy them into plain objects.
  const plain = <T>(row: unknown): T => ({ ...(row as object) }) as T;

  return {
    async execAsync(sql) {
      db.exec(sql);
    },
    async runAsync(sql, params: SqlValue[]) {
      const result = db.prepare(sql).run(...params);
      return { changes: Number(result.changes) };
    },
    async getFirstAsync<T>(sql: string, params: SqlValue[]) {
      const row = db.prepare(sql).get(...params);
      return row === undefined ? null : plain<T>(row);
    },
    async getAllAsync<T>(sql: string, params: SqlValue[]) {
      return db
        .prepare(sql)
        .all(...params)
        .map((row) => plain<T>(row));
    },
    async withTransactionAsync(task) {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    close() {
      db.close();
    },
  };
}
