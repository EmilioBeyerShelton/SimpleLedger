// Dedicated Worker that owns the actual sqlite-wasm/OPFS database.
//
// This has to be a Worker, not a main-thread module: the OPFS SAHPool VFS
// needs `FileSystemFileHandle.prototype.createSyncAccessHandle`, and
// browsers only expose that synchronous API inside a dedicated Worker's
// global scope — never on the main thread (calling
// `installOpfsSAHPoolVfs()` from the main thread throws "Missing required
// OPFS APIs.", which is the whole reason this file exists; an earlier
// version of this adapter assumed SAHPool was main-thread-safe and it
// isn't). See ARCHITECTURE.md ("Web: why a Worker").
//
// Talks to WebPersistenceAdapter (web.ts) over postMessage — a small
// request/response RPC keyed by `id`, handling exactly the operations
// SqlExecutor + the linked-file byte export/import need. Kept minimal and
// self-contained (no imports from src/infrastructure/db/*) since a Worker's module
// graph is bundled separately from the main app.
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';

const DB_FILE = '/ledger.sqlite3';
const POOL_NAME = 'simpleledger-opfs';
// Fallback path when OPFS itself is unavailable — an ordinary file inside
// Emscripten's in-memory MEMFS, not OPFS. Session-only: nothing here
// survives a worker restart/reload.
const MEM_DB_FILE = '/ledger-session-only.sqlite3';

let sqlite3: any;
let poolUtil: any;
let db: any;
let persistent = true;

// The feature check sqlite-wasm's own `installOpfsSAHPoolVfs()` runs
// internally, duplicated here so `ensureOpen()` can tell "this browser
// fundamentally can't do OPFS" apart from "OPFS is fine, the pool is just
// busy right now" (see ensureOpen()'s own comment) instead of treating
// every rejection the same way. Fails whenever the page isn't a secure
// context (plain-http LAN preview, common when testing the mobile-first
// layout on a phone), the browser predates OPFS sync access handles, or —
// notably — Safari's Private Browsing mode, which exposes none of the
// OPFS storage APIs at all.
function hasOpfsSupport(): boolean {
  const g = globalThis as any;
  return !!(
    g.FileSystemHandle &&
    g.FileSystemDirectoryHandle &&
    g.FileSystemFileHandle?.prototype?.createSyncAccessHandle &&
    (navigator as any)?.storage?.getDirectory
  );
}

function openFallbackDb(): void {
  poolUtil = null;
  db = new sqlite3.oo1.DB(MEM_DB_FILE, 'c');
  persistent = false;
}

async function sleep(ms: number): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, ms));
}

async function ensureOpen(): Promise<void> {
  if (db) return;
  sqlite3 = await sqlite3InitModule();

  if (!hasOpfsSupport()) {
    console.warn('OPFS unsupported here, falling back to an in-memory (session-only) database');
    openFallbackDb();
    return;
  }

  // The SAHPool VFS holds an exclusive lock on its OPFS files for as long
  // as a worker keeps them open — see ARCHITECTURE.md ("Web: why a
  // Worker"). A page that's mid-teardown (this is the same race
  // useLedgerStore.ts's init() already documents for React StrictMode's
  // double-invoke, but it isn't StrictMode-specific: Vite's dev client
  // does a full reload — not a component-level Fast Refresh — for any
  // edit to a non-component module like this one or useLedgerStore.ts,
  // and the *previous* page's worker doesn't necessarily finish releasing
  // its handles before the *new* page's worker starts up) can leave the
  // pool transiently locked even though the browser fully supports it.
  // Retrying a few times, rather than falling back to an empty in-memory
  // db on the very first failure, is what tells those two situations
  // apart — without it, every dev-server reload looked exactly like
  // "this browser doesn't support OPFS": the always-on store would open
  // empty (defaultData()) instead of the real, still-intact OPFS
  // database, which nothing had actually deleted.
  const maxAttempts = 6;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      poolUtil = await sqlite3.installOpfsSAHPoolVfs({ name: POOL_NAME });
      db = new poolUtil.OpfsSAHPoolDb(DB_FILE);
      persistent = true;
      return;
    } catch (err) {
      if (attempt === maxAttempts) {
        console.warn(
          'OPFS pool still unavailable after retries (likely locked by another open tab of this app) — falling back to an in-memory (session-only) database:',
          err
        );
        openFallbackDb();
        return;
      }
      await sleep(100 * attempt);
    }
  }
}

interface Request {
  id: number;
  type: 'init' | 'run' | 'all' | 'export' | 'import';
  sql?: string;
  params?: unknown[];
  bytes?: Uint8Array;
}

self.onmessage = async (e: MessageEvent<Request>) => {
  const { id, type, sql, params, bytes } = e.data;
  try {
    let result: unknown;
    switch (type) {
      case 'init':
        await ensureOpen();
        result = { persistent };
        break;
      case 'run':
        await ensureOpen();
        db.exec({ sql, bind: params ?? [] });
        break;
      case 'all': {
        await ensureOpen();
        const resultRows: unknown[] = [];
        db.exec({ sql, bind: params ?? [], rowMode: 'object', resultRows });
        result = resultRows;
        break;
      }
      case 'export':
        await ensureOpen();
        result = persistent
          ? await poolUtil.exportFile(DB_FILE)
          : sqlite3.capi.sqlite3_js_db_export(db.pointer);
        break;
      case 'import':
        await ensureOpen();
        if (db) {
          db.close();
          db = null;
        }
        if (persistent) {
          await poolUtil.importDb(DB_FILE, bytes);
          db = new poolUtil.OpfsSAHPoolDb(DB_FILE);
        } else {
          // sqlite3_js_vfs_create_file() is deprecated (can crash on debug
          // builds); sqlite3_js_posix_create_file() is its documented
          // replacement for exactly this "unix"/MEMFS VFS case.
          sqlite3.capi.sqlite3_js_posix_create_file(MEM_DB_FILE, bytes);
          db = new sqlite3.oo1.DB(MEM_DB_FILE, 'c');
        }
        break;
    }
    (self as unknown as Worker).postMessage({ id, ok: true, result });
  } catch (err: any) {
    (self as unknown as Worker).postMessage({ id, ok: false, error: String(err?.message || err) });
  }
};
