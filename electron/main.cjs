// Electron main process — the macOS desktop shell.
//
// Responsibilities:
//  1. Open the app window and load the built Vite bundle.
//  2. Own the on-disk SQLite database the ledger data lives in (in the
//     user's Application Support directory) and expose read/write/pick-file
//     over IPC — this is the macOS half of the persistence story described
//     in ARCHITECTURE.md ("Persistence layer: SQLite"). The renderer never
//     touches Node's `fs` or `better-sqlite3` directly; everything goes
//     through the typed bridge in preload.cjs, and the wire format at that
//     boundary stays plain JSON (a serialized LedgerData) — this file is
//     the only place that translates JSON <-> SQLite rows on macOS.
//
//     Schema, migrations, AND the LedgerData <-> row read/write logic are
//     all shared with web + iOS via electron/generated/db.cjs, an esbuild
//     bundle of src/infrastructure/db/migrations/* + src/infrastructure/db/ledgerRepository.ts
//     (see scripts/build-electron-db.mjs — run automatically by the
//     electron:dev/electron:preview/electron:build scripts). This file no
//     longer carries its own hand-duplicated copy of any of that — the
//     SqlExecutor wrapper below (makeSyncExecutor) is the only
//     Electron-specific code left, needed because better-sqlite3 is
//     synchronous and every shared function expects the same async
//     SqlExecutor interface web.ts/capacitor.ts drive.
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const os = require('node:os');
const crypto = require('node:crypto');
const Database = require('better-sqlite3');
const {
  runMigrations,
  loadMigrationsFromDisk,
  readLedgerData,
  writeLedgerData
} = require('./generated/db.cjs');

// Repo root in dev (electron/../drizzle); electron-builder's `files` list
// ships `drizzle/**/*` as a sibling of `electron/**/*` in the packaged
// app too (see package.json's `build.files`), so this same relative path
// resolves correctly either way.
const migrationsDir = path.join(__dirname, '../drizzle');

// `app.isPackaged` is false any time you run `electron .` from source —
// including a production-style preview of the built `dist/` bundle — so it
// can't tell "dev server" apart from "load the build." Use an explicit env
// var instead (set by the `electron:dev` script below, which is the only
// place a dev server is actually running).
const isDev = process.env.ELECTRON_DEV_SERVER_URL != null;
const devServerUrl = process.env.ELECTRON_DEV_SERVER_URL || 'http://localhost:5173';
const userDataDir = app.getPath('userData');
const defaultDbFile = path.join(userDataDir, 'ledger.sqlite3');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 780,
    minWidth: 720,
    minHeight: 560,
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (isDev) {
    mainWindow.loadURL(devServerUrl);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ---------- SQLite schema (via shared migrations) + LedgerData read/write ----------
// The DDL lives in ./drizzle/*.sql (generated from src/infrastructure/db/drizzleSchema.ts
// by `drizzle-kit generate`); readLedgerData()/writeLedgerData() (from
// electron/generated/db.cjs, i.e. src/infrastructure/db/ledgerRepository.ts) do the
// actual LedgerData <-> row translation, identically to web.ts/capacitor.ts.
// This file's only remaining job is wrapping better-sqlite3's synchronous
// API in the same async SqlExecutor shape those functions expect.

// Wraps better-sqlite3's synchronous API in the same async SqlExecutor
// shape web.ts/capacitor.ts drive runMigrations() through, so this app has
// exactly one migration algorithm instead of a per-platform copy. `run`/
// `all` stay synchronous under the hood (better-sqlite3 has no async
// mode) — only the Promise wrapper is new, to satisfy the shared
// interface's signature.
function makeSyncExecutor(db) {
  return {
    async run(sql, params = []) {
      db.prepare(sql).run(...params);
    },
    async all(sql, params = []) {
      return db.prepare(sql).all(...params);
    },
    async transaction(fn) {
      db.exec('BEGIN');
      try {
        await fn();
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    }
  };
}

async function openDb(filePath) {
  const db = new Database(filePath);
  db.pragma('journal_mode = WAL');
  const migrations = loadMigrationsFromDisk(migrationsDir);
  await runMigrations(makeSyncExecutor(db), migrations);
  return db;
}

async function readLedgerDataFromDb(filePath) {
  const db = await openDb(filePath);
  try {
    return await readLedgerData(makeSyncExecutor(db));
  } finally {
    db.close();
  }
}

// `previous`, when given, lets writeLedgerData() (see ledgerRepository.ts)
// write only the rows that actually changed instead of replacing every
// table — see electron.ts's persistLocal(), which is the one caller that
// has a meaningful "previous" to pass (the linked-file mirror and manual
// backup/restore paths below always call this without one, which
// correctly falls back to a full replace — they're wholesale-replacing a
// *different* database than the one `previous` would describe).
async function writeLedgerDataToDb(filePath, data, previous) {
  const db = await openDb(filePath);
  try {
    await writeLedgerData(makeSyncExecutor(db), data, previous);
  } finally {
    db.close();
  }
}

// ---------- Persistence IPC ----------
// Mirrors src/data/types.ts (PersistenceAdapter). Errors are
// returned as { ok: false, error } rather than thrown, since they cross an
// IPC boundary and Error objects don't serialize cleanly. The wire format
// for `data`/`contents` is always a JSON string — SQLite specifics never
// leave this file.

ipcMain.handle('ledger:getDefaultPath', () => defaultDbFile);

ipcMain.handle('ledger:dbRead', async (_evt, filePath) => {
  const target = filePath || defaultDbFile;
  try {
    if (!fsSync.existsSync(target)) return { ok: true, data: null };
    const data = await readLedgerDataFromDb(target);
    return { ok: true, data: JSON.stringify(data) };
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  }
});

ipcMain.handle('ledger:dbWrite', async (_evt, filePath, jsonContents, previousJsonContents) => {
  try {
    const target = filePath || defaultDbFile;
    await fs.mkdir(path.dirname(target), { recursive: true });
    const data = JSON.parse(jsonContents);
    const previous = previousJsonContents ? JSON.parse(previousJsonContents) : undefined;
    await writeLedgerDataToDb(target, data, previous);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  }
});

// Used only for the manual "upload backup" flow (Settings tab): the
// renderer reads a .sqlite3 file the user picked into memory (a File
// object's bytes, via the standard Web File API — no IPC needed for that
// part) and hands the raw bytes here. better-sqlite3 has no "open from an
// in-memory buffer" API, only a file path, so this writes the bytes to a
// throwaway temp file, reads it with the normal DB-reading code path, and
// cleans up — the renderer never needs to know a temp file was involved.
ipcMain.handle('ledger:dbReadFromBytes', async (_evt, bytes) => {
  const tempPath = path.join(os.tmpdir(), `ledger-upload-${crypto.randomUUID()}.sqlite3`);
  try {
    await fs.writeFile(tempPath, Buffer.from(bytes));
    const data = await readLedgerDataFromDb(tempPath);
    return { ok: true, data: JSON.stringify(data) };
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  } finally {
    await fs.unlink(tempPath).catch(() => {});
  }
});

ipcMain.handle('ledger:pickOpenFile', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [{ name: 'SQLite database', extensions: ['sqlite3', 'sqlite', 'db'] }]
  });
  if (result.canceled || !result.filePaths[0]) return { ok: false, canceled: true };
  return { ok: true, filePath: result.filePaths[0] };
});

ipcMain.handle('ledger:pickSaveFile', async (_evt, defaultName) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: defaultName || 'ledger.sqlite3',
    filters: [{ name: 'SQLite database', extensions: ['sqlite3', 'sqlite', 'db'] }]
  });
  if (result.canceled || !result.filePath) return { ok: false, canceled: true };
  return { ok: true, filePath: result.filePath };
});
