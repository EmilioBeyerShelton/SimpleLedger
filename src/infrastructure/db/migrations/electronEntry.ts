// Single entry point esbuild bundles into electron/generated/db.cjs — the
// bridge that lets electron/main.cjs (outside Vite's module graph, can't
// `import` TypeScript directly) share this app's real migration logic
// instead of hand-duplicating it. See scripts/build-electron-db.mjs and
// CLAUDE.md rule 9's "KEEP IN SYNC" discipline, which this removes the
// need for on the schema/migration side specifically.
export { runMigrations } from './runner';
export { loadMigrationsFromDisk } from './loadMigrationsNode';
export { readLedgerData, writeLedgerData } from '../ledgerRepository';
