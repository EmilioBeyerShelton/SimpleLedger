// Core data shape — a direct TypeScript port of the schema documented in
// the original README.md ("Data shape"). Kept intentionally flat and
// JSON-serializable since it's what gets written verbatim to disk/file by
// every persistence adapter.

export interface Account {
  /** Dotted hierarchy path, e.g. "expenses.groceries.edeka". Also the identifier. */
  id: string;
  /** Display name, e.g. "EDEKA". */
  title: string;
}

export interface Transaction {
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
   * (see lib/utils/image.ts) before it ever reaches this object — a
   * `data:image/jpeg;base64,...` data URL, or null/omitted if none. Stored
   * as TEXT in SQLite (see lib/db/schema.ts), same as everywhere else this
   * object travels (JSON over the Electron IPC boundary, JSON backups). */
  photo?: string | null;
}

export interface Group {
  id: number;
  name: string;
  members: string[];
  /** null = open-ended, no cap. */
  budget: number | null;
}

export interface Split {
  member: string;
  amount: number;
}

/** Join table: links a transaction to a budget/group. Optional, many-to-one,
 * purely informational — it never affects account balances. */
export interface GroupTransaction {
  id: number;
  groupId: number;
  transactionId: number;
  splits: Split[];
}

export interface Settings {
  defaultAccountId: string | null;
  /** True once the first-visit "try demo data?" prompt has been shown and
   * dismissed (either choice). Optional/backfillable — normalize() backfills
   * `true` for any pre-existing dataset that already has real content, so
   * upgrading users don't get the prompt resurfaced; only a genuinely fresh
   * install starts out `false`. */
  hasSeenWelcome?: boolean;
  /** True while the currently-loaded data is the generated demo dataset and
   * the user hasn't yet said whether to keep or discard it. Sticks around
   * across reloads (it's part of LedgerData, not view state) so the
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
}

export interface LedgerData {
  accounts: Account[];
  transactions: Transaction[];
  groups: Group[];
  groupTransactions: GroupTransaction[];
  settings: Settings;
}

/** Payload shape used by the Add/Edit expense form — a transaction plus an
 * optional group link, which the store splits apart into `transactions` +
 * `groupTransactions` on save. */
export interface TransactionFormPayload {
  title: string;
  amount: number;
  date: string;
  from: string;
  to: string;
  groupId: number | null;
  splits: Split[] | null;
  photo?: string | null;
}

export interface AccountFormPayload {
  title: string;
  id: string;
  oldId: string | null;
  makeDefault: boolean;
}
