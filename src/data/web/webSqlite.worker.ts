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
// Even inside the worker, `installOpfsSAHPoolVfs()` itself can still
// reject with that same "Missing required OPFS APIs." — sqlite-wasm's own
// feature check (`FileSystemHandle`/`FileSystemDirectoryHandle`/
// `FileSystemFileHandle.prototype.createSyncAccessHandle`/
// `navigator.storage.getDirectory` all present) fails whenever the page
// isn't a secure context (plain-http LAN preview, common when testing the
// mobile-first layout on a phone), the browser predates OPFS sync access
// handles, or — notably — Safari's Private Browsing mode, which exposes
// none of the OPFS storage APIs at all. `ensureOpen()` below falls back to
// a plain in-memory `sqlite3.oo1.DB`, backed by Emscripten's MEMFS (the
// default "unix" VFS, no OPFS involved), so the app stays fully usable for
// the session — it just won't survive a reload. `persistent` records which
// mode we ended up in; `web.ts` surfaces it via
// `WebPersistenceAdapter.isStoragePersistent()` so the UI can warn the
// user instead of the whole store silently hanging (see that file and
// useLedgerStore.ts's `init()` for the rest of this chain).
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

async function ensureOpen(): Promise<void> {
  if (db) return;
  sqlite3 = await sqlite3InitModule();
  try {
    poolUtil = await sqlite3.installOpfsSAHPoolVfs({ name: POOL_NAME });
    db = new poolUtil.OpfsSAHPoolDb(DB_FILE);
    persistent = true;
  } catch (err) {
    console.warn('OPFS unavailable, falling back to an in-memory (session-only) database:', err);
    poolUtil = null;
    db = new sqlite3.oo1.DB(MEM_DB_FILE, 'c');
    persistent = false;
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
