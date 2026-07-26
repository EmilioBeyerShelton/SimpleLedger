import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import path from 'node:path';

// --host (`npm run dev -- --host`) is what exposes the dev server to the
// LAN for testing on a real phone — and the *only* case that needs HTTPS
// here: http://localhost is already a secure context per spec (so the
// OPFS APIs WebPersistenceAdapter needs — see web.ts/webSqlite.worker.ts —
// already work there over plain http), but http://<lan-ip>:5173 isn't.
// Reading process.argv directly (rather than Vite's `command`/`mode`
// configEnv, neither of which exposes raw CLI flags) so plain `npm run
// dev` stays on http — no self-signed-cert warning to click through
// unless you're actually network-hosting.
const networkHosted = process.argv.some(arg => arg === '--host' || arg.startsWith('--host='));

// Relative base so the built app works when loaded via file:// (Capacitor
// WebView and Electron both load index.html straight off disk).
export default defineConfig({
  base: './',
  // basicSsl() only applies to `vite`/`vite preview` (serve mode) to begin
  // with, never `vite build` — a self-signed cert has no bearing on the
  // production build. Gated on networkHosted on top of that (see above).
  plugins: [react(), ...(networkHosted ? [basicSsl()] : [])],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  server: {
    port: 5173,
    strictPort: true
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  },
  // @sqlite.org/sqlite-wasm (used by src/data/web/web.ts) ships its
  // own WASM/worker assets that esbuild's dependency pre-bundling mangles,
  // and it needs ES-module-format workers — both are the package's own
  // documented Vite integration requirements, not something specific to
  // this app.
  optimizeDeps: {
    exclude: ['@sqlite.org/sqlite-wasm']
  },
  worker: {
    format: 'es'
  }
});
