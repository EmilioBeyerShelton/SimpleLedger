// Web + iOS migration loader. Both platforms go through this same Vite
// build (the iOS shell is Capacitor's WKWebView loading the identical
// `dist/` bundle web gets — see ARCHITECTURE.md), so both can read
// migrations the same way: bundled into the JS at build time via
// `import.meta.glob`, since neither runtime has synchronous filesystem
// access to read ./drizzle/*.sql the way Electron's main process can
// (see electron/main.cjs's loadMigrationsFromDisk instead).
import type { MigrationEntry } from './runner';
import { splitStatements, fnv1aHash } from './parse';
import journal from '../../../../drizzle/meta/_journal.json';

const sqlModules = import.meta.glob('/drizzle/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true
}) as Record<string, string>;

export function loadBundledMigrations(): MigrationEntry[] {
  return (journal.entries as { tag: string; when: number }[])
    .slice()
    .sort((a, b) => a.when - b.when)
    .map(entry => {
      const path = `/drizzle/${entry.tag}.sql`;
      const raw = sqlModules[path];
      if (!raw) {
        throw new Error(`Missing bundled migration file for "${entry.tag}" (expected ${path})`);
      }
      return {
        tag: entry.tag,
        hash: fnv1aHash(raw),
        folderMillis: entry.when,
        sql: splitStatements(raw)
      };
    });
}
