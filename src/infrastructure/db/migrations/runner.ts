// Platform-agnostic migration runner. Applies pending migrations (see
// MigrationEntry below) against any SqlExecutor — the same algorithm runs
// on web (sqlite-wasm), iOS (@capacitor-community/sqlite), and macOS
// (better-sqlite3, wrapped in a SqlExecutor — see electron/main.cjs),
// so there's exactly one place that decides "what's pending" and "how a
// migration gets marked applied," not a per-platform reimplementation.
//
// Bootstrapping existing installs: every user who installed this app
// before migrations existed already has a database whose schema was
// created by the old ad-hoc `CREATE TABLE IF NOT EXISTS` + best-effort
// `ALTER TABLE ADD COLUMN` path (see the previous schema.ts). That schema
// is, by construction, identical to what this app's first generated
// migration (index 0) would create — see drizzleSchema.ts's staging note.
// So the first time this runner sees a database with no
// `__drizzle_migrations` table but an `accounts` table that already
// exists, it records migration 0 as applied *without* re-running its
// `CREATE TABLE` statements (which would otherwise fail with "table
// already exists"), then proceeds normally with anything after it. A
// genuinely fresh install has neither table yet, so every migration runs
// for real, in order, starting from 0.
import type { SqlExecutor } from '../sqlExecutor';

export interface MigrationEntry {
  /** e.g. "0000_sturdy_mentallo" — drizzle-kit's generated file tag. */
  tag: string;
  /** Content hash, used only for this table's own bookkeeping — doesn't
   * need to match drizzle-kit's internal hash format, since nothing
   * outside this runner ever reads it. */
  hash: string;
  /** Epoch ms this migration was generated — the ordering/"is this newer
   * than what's applied" key, sourced from drizzle/meta/_journal.json's
   * `when` field. */
  folderMillis: number;
  /** Individual SQL statements to run, in order, inside one transaction. */
  sql: string[];
}

const MIGRATIONS_TABLE = '__drizzle_migrations';

async function tableExists(exec: SqlExecutor, name: string): Promise<boolean> {
  const rows = await exec.all<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`,
    [name]
  );
  return rows.length > 0;
}

export async function runMigrations(
  exec: SqlExecutor,
  migrations: MigrationEntry[]
): Promise<void> {
  if (migrations.length === 0) return;

  const migrationsTableExisted = await tableExists(exec, MIGRATIONS_TABLE);
  await exec.run(
    `CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       hash TEXT NOT NULL,
       created_at INTEGER NOT NULL
     )`
  );

  const lastApplied = await exec.all<{ created_at: number }>(
    `SELECT created_at FROM ${MIGRATIONS_TABLE} ORDER BY created_at DESC LIMIT 1`
  );
  let lastAppliedMillis: number | null = lastApplied[0]?.created_at ?? null;

  if (!migrationsTableExisted && lastAppliedMillis === null) {
    const hasPreExistingSchema = await tableExists(exec, 'accounts');
    if (hasPreExistingSchema) {
      const baseline = migrations[0];
      await exec.run(`INSERT INTO ${MIGRATIONS_TABLE} (hash, created_at) VALUES (?, ?)`, [
        baseline.hash,
        baseline.folderMillis
      ]);
      lastAppliedMillis = baseline.folderMillis;
    }
  }

  const pending = migrations.filter(
    m => lastAppliedMillis === null || m.folderMillis > lastAppliedMillis
  );
  if (pending.length === 0) return;

  await exec.transaction(async () => {
    for (const migration of pending) {
      for (const statement of migration.sql) {
        await exec.run(statement);
      }
      await exec.run(`INSERT INTO ${MIGRATIONS_TABLE} (hash, created_at) VALUES (?, ?)`, [
        migration.hash,
        migration.folderMillis
      ]);
    }
  });
}
