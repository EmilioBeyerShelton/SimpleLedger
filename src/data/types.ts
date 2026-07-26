// Persistence contract every platform adapter (data/web, data/ios,
// data/macos) implements. See ARCHITECTURE.md ("Persistence layer") for the
// full design rationale.
//
// The store (business/store/useLedgerStore.ts) only ever talks to this
// interface — it has no idea whether it's running in a browser tab, an
// Electron BrowserWindow, or an iOS WKWebView. That's the whole point of
// the abstraction: one React/Zustand codebase, three storage backends.
//
// `PersistedLedgerData` is the Data Domain's own name for the type it
// hands to (and accepts back from) the Business Domain — Business is only
// ever allowed to *read* it, immediately converting it into its own
// `LedgerData` Model via business/shared/mappers.ts's
// `toBusinessLedgerData()`, never forwarding this type itself up to
// Presentation. It's a re-export of infrastructure/db/ledgerTypes.ts's
// `Db*` types rather than a hand-duplicated copy — Infrastructure is the
// lowest layer that actually knows this shape (it's what
// ledgerRepository.ts reads/writes), and Data Domain is allowed to depend
// downward on Infrastructure, so re-exporting under this layer's own name
// is how Data Domain "owns" the type without a second, drift-prone
// declaration of the same six-table tree. See
// ARCHITECTURE_GUIDELINES.md's "Layer-owned types and the mapper chain".
import type {
  DbLedgerData as PersistedLedgerData,
  DbAccount as PersistedAccount,
  DbTransaction as PersistedTransaction,
  DbTransactionStatus as PersistedTransactionStatus,
  DbGroup as PersistedGroup,
  DbSplit as PersistedSplit,
  DbGroupTransaction as PersistedGroupTransaction,
  DbSettings as PersistedSettings
} from '@/infrastructure/db/ledgerTypes';

export type {
  PersistedLedgerData,
  PersistedAccount,
  PersistedTransaction,
  PersistedTransactionStatus,
  PersistedGroup,
  PersistedSplit,
  PersistedGroupTransaction,
  PersistedSettings
};

export type Platform = 'web' | 'macos' | 'ios';

export interface FileLinkStatus {
  /** Whether this platform supports linking an external/visible file at all. */
  supported: boolean;
  /** Whether a file is currently linked. */
  linked: boolean;
  /** Display name of the linked file, if any. */
  name: string | null;
  /** True when the link exists but permission/handle needs to be re-granted. */
  needsReconnect: boolean;
  error: string | null;
}

export const UNSUPPORTED_FILE_STATUS: FileLinkStatus = {
  supported: false,
  linked: false,
  name: null,
  needsReconnect: false,
  error: null
};

export interface LoadResult {
  data: PersistedLedgerData;
  fileStatus: FileLinkStatus;
}

export interface PersistenceAdapter {
  platform: Platform;

  /** True if `connectNew` (create a brand-new linked file) is meaningful here. */
  readonly canCreateNewLinkedFile: boolean;

  /** Load whatever was last saved (always-on local store), and reconcile
   * with a linked file if one is remembered from a previous session. */
  loadInitial(): Promise<LoadResult>;

  /** Persist to the always-on local store (localStorage / Preferences /
   * the app-support JSON file) — called on every mutation. `previous` is
   * the in-memory PersistedLedgerData this mutation started from, when known
   * (useLedgerStore's mutate() always has it); adapters use it to write
   * only what actually changed instead of replacing every row every time
   * — see ledgerRepository.ts's writeLedgerData(). Omit it when there's
   * no meaningful "previous" (e.g. right after loading/restoring an
   * entirely different dataset), which correctly falls back to a full
   * replace. */
  persistLocal(data: PersistedLedgerData, previous?: PersistedLedgerData): Promise<void>;

  /** Mirror a save out to the linked file, if any is connected. No-op
   * otherwise. Should update fileStatus (via the returned status) on
   * failure rather than throwing, since this runs on every keystroke-driven
   * save and shouldn't crash the app. */
  writeLinkedFile(data: PersistedLedgerData): Promise<FileLinkStatus | null>;

  /** Open a file picker and link to an existing file, replacing current data. */
  connectExisting(): Promise<LoadResult | null>;

  /** Create a brand-new file and link to it (web + macOS only). */
  connectNew(): Promise<LoadResult | null>;

  /** Re-request permission / re-read the already-linked file. */
  reconnect(): Promise<LoadResult | null>;

  /** Forget the linked file (local data is untouched). */
  disconnect(): Promise<void>;

  /** Whether the always-on local store (rule: never the linked file — see
   * `persistLocal`) is actually durable across a reload on this platform.
   * Always `true` on iOS/macOS. On web this can be `false`: the SQLite
   * OPFS VFS needs browser APIs (`FileSystemFileHandle.createSyncAccessHandle`,
   * `navigator.storage.getDirectory`) that are missing on non-secure
   * origins, older Firefox/Safari, and — notably — Safari Private
   * Browsing, which exposes none of them. `WebPersistenceAdapter` falls
   * back to an in-memory database in that case so the app stays usable,
   * and this reports that fallback so the UI can warn the user instead of
   * silently losing their session's changes on reload. Only meaningful
   * after `loadInitial()` has resolved. */
  isStoragePersistent(): boolean;

  /** Manual backup: save a timestamped .sqlite3 database snapshot (download /
   * share sheet). Unlike `writeLinkedFile`, this is a one-shot export the
   * user explicitly triggers, not something kept in sync on every save. */
  downloadBackup(data: PersistedLedgerData): Promise<void>;

  /** Manual restore: read a .sqlite3 file the user picked, replace the
   * local store's contents with it, and return the resulting data. */
  uploadBackup(file: File): Promise<unknown>;

  getFileStatus(): FileLinkStatus;
}
