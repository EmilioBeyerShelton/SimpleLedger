// Turns any SqlExecutor (web's Worker RPC, iOS's Capacitor plugin,
// Electron's better-sqlite3-backed executor — see electron/main.cjs's
// makeSyncExecutor) into a real drizzle-orm query-builder instance, via
// drizzle-orm's `sqlite-proxy` driver. This is what lets
// ledgerRepository.ts read/write through `db.select()`/`db.insert()`
// instead of hand-written SQL strings, on every platform, without each
// platform needing a different native Drizzle driver — the actual
// SQL execution still goes through the exact same SqlExecutor.run/all
// every adapter already implements.
//
// Row-shape contract (verified against drizzle-orm's sqlite-proxy session
// internals, not just its public types): for `method === 'run'`, the
// callback's return value is ignored beyond the empty `rows` array — but
// for `'all'`/`'get'`, drizzle maps each row positionally against the
// query's selected columns (`mapResultRow`), so every row must come back
// as an **array of values in column order**, not an object keyed by
// column name. SqlExecutor.all() returns row objects (every adapter
// builds them column-by-column in SELECT order), so `Object.values(row)`
// reliably recovers that order — this only holds because every adapter
// preserves insertion order when building result rows; don't reorder
// columns after the fact without re-checking this assumption.
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import type { SqlExecutor } from './sqlExecutor';
import * as schema from './drizzleSchema';

export function createDrizzleDb(exec: SqlExecutor) {
  return drizzle(
    async (sql, params, method) => {
      if (method === 'run') {
        await exec.run(sql, params);
        return { rows: [] };
      }
      const rows = await exec.all<Record<string, unknown>>(sql, params);
      return { rows: rows.map(row => Object.values(row)) };
    },
    { schema }
  );
}

export type DrizzleDb = ReturnType<typeof createDrizzleDb>;
