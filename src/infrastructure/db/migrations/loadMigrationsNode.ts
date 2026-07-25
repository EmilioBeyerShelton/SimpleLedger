// Electron-only migration loader. Reads the same ./drizzle/*.sql +
// meta/_journal.json files the web/iOS Vite build bundles at compile time
// (see loadMigrations.ts) — mirrored logic, not literally shared code,
// because this needs to run inside a plain esbuild CJS bundle that
// electron/main.cjs `require()`s (see scripts/build-electron-db.mjs),
// not through Vite's module graph. Node's real filesystem makes this the
// simpler of the two loaders: no build-time bundling of the SQL text
// itself needed, just a relative path to the ./drizzle folder shipped
// alongside the packaged app (see package.json's electron-builder
// `files` list).
import fs from 'node:fs';
import path from 'node:path';
import type { MigrationEntry } from './runner';
import { splitStatements, fnv1aHash } from './parse';

export function loadMigrationsFromDisk(migrationsDir: string): MigrationEntry[] {
  const journalPath = path.join(migrationsDir, 'meta', '_journal.json');
  const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8')) as {
    entries: { tag: string; when: number }[];
  };
  return journal.entries
    .slice()
    .sort((a, b) => a.when - b.when)
    .map(entry => {
      const raw = fs.readFileSync(path.join(migrationsDir, `${entry.tag}.sql`), 'utf8');
      return {
        tag: entry.tag,
        hash: fnv1aHash(raw),
        folderMillis: entry.when,
        sql: splitStatements(raw)
      };
    });
}
