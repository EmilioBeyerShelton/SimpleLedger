// Bundles src/infrastructure/db/migrations/electronEntry.ts (TypeScript,
// part of Vite's module graph) into electron/generated/db.cjs — a plain
// CJS file electron/main.cjs can `require()` directly, since the main
// process runs outside Vite and can't import TypeScript itself. Run before
// any Electron launch (see package.json's
// electron:dev/electron:preview/electron:build scripts, which all run this
// first) and whenever src/infrastructure/db/migrations/*.ts changes.
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

await build({
  entryPoints: [path.join(root, 'src/infrastructure/db/migrations/electronEntry.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: path.join(root, 'electron/generated/db.cjs'),
  logLevel: 'info'
});
