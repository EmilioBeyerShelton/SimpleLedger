// Infrastructure-owned persisted-data shape — a direct TypeScript port of
// the schema documented in the original README.md ("Data shape"), and the
// shape ledgerRepository.ts's readLedgerData()/writeLedgerData() actually
// reads/writes via drizzleSchema.ts + mapping.ts. Kept intentionally flat
// and JSON-serializable since it's what gets written verbatim to disk/file
// by every platform's data/ adapter.
//
// This is the lowest layer that knows this shape, so it's the layer that
// owns and names it (`Db*` prefix) — the Data Domain (`src/data/`) re-
// exports it as its own `Persisted*` types (see src/data/types.ts) rather
// than reaching past Infrastructure's boundary, and the Business Domain
// never imports these `Db*` types directly: it only ever sees them
// through the Data Domain's `Persisted*` aliases, converted into its own
// `LedgerData`/`Account`/... Models by business/shared/mappers.ts. See
// ARCHITECTURE_GUIDELINES.md's "Layer-owned types and the mapper chain".
export interface DbAccount {
  /** Dotted hierarchy path, e.g. "expenses.groceries.edeka". Also the identifier. */
  id: string;
  /** Display name, e.g. "EDEKA". */
  title: string;
}

/** Only value in use today is 'flagged' (a likely-duplicate transaction
 * from a CSV import, kept in the ledger but marked for review) — kept as a
 * narrow union rather than a bare `string` so a typo can't silently create
 * a status nothing ever checks for. Absent/undefined means "normal". */
export type DbTransactionStatus = 'flagged';

export interface DbTransaction {
  id: number;
  /** ISO date string, YYYY-MM-DD. */
  date: string;
  title: string;
  amount: number;
  /** Account id money leaves. */
  from: string;
  /** Account id money arrives at. */
  to: string;
  /** Optional receipt/photo, already downscaled+recompressed client-side
   * (see infrastructure/utils/image.ts) before it ever reaches this object —
   * a `data:image/jpeg;base64,...` data URL, or null/omitted if none. Stored
   * as TEXT in SQLite (see drizzleSchema.ts), same as everywhere else this
   * object travels (JSON over the Electron IPC boundary, JSON backups). */
  photo?: string | null;
  /** Free-form labels, e.g. ['imported'] for CSV-imported transactions.
   * Optional/backfillable — undefined/[] means no tags. */
  tags?: string[];
  /** See DbTransactionStatus. Optional/backfillable — undefined means
   * "normal", not "unknown". */
  status?: DbTransactionStatus;
}

export interface DbGroup {
  id: number;
  name: string;
  members: string[];
  /** null = open-ended, no cap. */
  budget: number | null;
}

export interface DbSplit {
  member: string;
  amount: number;
}

/** Join table: links a transaction to a budget/group. Optional, many-to-one,
 * purely informational — it never affects account balances. */
export interface DbGroupTransaction {
  id: number;
  groupId: number;
  transactionId: number;
  splits: DbSplit[];
}

export interface DbSettings {
  defaultAccountId: string | null;
  /** True once the first-visit "try demo data?" prompt has been shown and
   * dismissed (either choice). Optional/backfillable — normalize() backfills
   * `true` for any pre-existing dataset that already has real content, so
   * upgrading users don't get the prompt resurfaced; only a genuinely fresh
   * install starts out `false`. */
  hasSeenWelcome?: boolean;
  /** True while the currently-loaded data is the generated demo dataset and
   * the user hasn't yet said whether to keep or discard it. Sticks around
   * across reloads (it's part of DbLedgerData, not view state) so the
   * keep/delete prompt reappears on every visit until resolved. */
  isDemoData?: boolean;
  /** Symbol/code appended to every formatted amount, e.g. "€", "$", "CHF". */
  mainCurrency: string;
  /** An account id whose subtree marks "your own money" for display
   * purposes. A transaction is shown negative when its `from` account is
   * this account, or is on its path (i.e. `from` equals this id or starts
   * with `id + "."`) — meaning it's a spend out of the base asset account
   * or one of its descendants. Every other transaction (including income
   * into the base account) is shown positive. `null` disables the sign
   * entirely, keeping every amount unsigned. */
  baseAssetAccountId: string | null;
  /** accountId -> number of times that account's quick-filter chip has been
   * selected on the Transactions tab (see TransactionsPage's asset-account
   * chip row). Optional/backfillable — an account with no entry here has
   * simply never been picked yet, equivalent to a count of 0. Drives the
   * chips' display order (most-selected first). */
  accountChipCounts?: Record<string, number>;
  /** Account new CSV-imported transactions land on when no "to account"
   * column is mapped and the title classifier (see
   * @/business/ledger's suggestToAccount) can't confidently guess one.
   * Optional/backfillable — defaultData()/normalize() always resolve this
   * to 'expenses.imported_expense' and guarantee that account exists, so
   * every reader can treat it as "always a valid account id" in practice,
   * but the type stays optional since older exports won't have the key. */
  importFallbackAccountId?: string;
}

export interface DbLedgerData {
  accounts: DbAccount[];
  transactions: DbTransaction[];
  groups: DbGroup[];
  groupTransactions: DbGroupTransaction[];
  settings: DbSettings;
}
