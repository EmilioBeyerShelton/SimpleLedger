export interface ElectronLedgerBridge {
  getDefaultPath(): Promise<string>;
  /** Reads a .sqlite3 file at `filePath` (or the default local db if omitted) and returns its contents as a JSON-serialized LedgerData string. */
  dbRead(
    filePath?: string | null
  ): Promise<{ ok: true; data: string | null } | { ok: false; error: string }>;
  /** Parses `jsonContents` as LedgerData and writes it into the .sqlite3 file at `filePath` (or the default local db if omitted). When `previousJsonContents` is given, only the rows that actually changed since it are written (see ledgerRepository.ts's writeLedgerData); omitted, this is a full replace. */
  dbWrite(
    filePath: string | null | undefined,
    jsonContents: string,
    previousJsonContents?: string
  ): Promise<{ ok: true } | { ok: false; error: string }>;
  /** Writes raw uploaded .sqlite3 bytes to a throwaway temp file, reads it via the normal DB-reading code path, and returns the resulting LedgerData as a JSON-serialized string. Used only for the manual "upload backup" flow. */
  dbReadFromBytes(
    bytes: Uint8Array
  ): Promise<{ ok: true; data: string } | { ok: false; error: string }>;
  pickOpenFile(): Promise<{ ok: true; filePath: string } | { ok: false; canceled: true }>;
  pickSaveFile(
    defaultName?: string
  ): Promise<{ ok: true; filePath: string } | { ok: false; canceled: true }>;
}

declare global {
  interface Window {
    electronLedger?: ElectronLedgerBridge;
  }
}
