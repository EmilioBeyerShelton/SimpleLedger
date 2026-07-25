// Shared by every migration loader (Vite-bundled for web/iOS, fs-based
// for Electron's main process) — turns one drizzle-kit-generated .sql
// file's raw text into the statement list + bookkeeping hash
// runner.ts needs.
export function splitStatements(rawSql: string): string[] {
  return rawSql
    .split('--> statement-breakpoint')
    .map(s => s.trim())
    .filter(Boolean);
}

// FNV-1a: deterministic, synchronous, no crypto module dependency (Web
// Crypto's subtle.digest is async; Node's `crypto` isn't available in the
// browser/webview). Only used as this app's own __drizzle_migrations
// bookkeeping key — not a security boundary, so a non-cryptographic hash
// is the right tool.
export function fnv1aHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
