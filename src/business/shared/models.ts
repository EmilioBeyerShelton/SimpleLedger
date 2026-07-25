// Business Domain Models — the shape every Command/Query in src/business/
// operates on. Declared fresh here rather than re-exported from the Data
// Domain's `Persisted*` types (src/data/types.ts): the Business Domain
// owns its own Model per ARCHITECTURE_GUIDELINES.md's "Layer-owned types
// and the mapper chain", and business/shared/mappers.ts is the one place
// that converts between the two. Fields are identical to `Persisted*`
// today — nothing in this app has yet needed the Business Model to diverge
// from the persisted shape — but the two are deliberately two separate
// declarations, not a type alias of one another, so a future feature that
// *does* need them to diverge (e.g. a computed/derived field business
// logic wants but storage doesn't) can do so without reaching back across
// the Data Domain boundary to change what gets persisted.
//
// `TransactionFormPayload`/`AccountFormPayload` are pure Business Domain
// concepts with no persisted counterpart at all — they're what
// Presentation's Add/Edit forms hand to `addTransaction`/`saveAccount`,
// which is itself a plain Command parameter type, not a Model.
export interface Account {
  /** Dotted hierarchy path, e.g. "expenses.groceries.edeka". Also the identifier. */
  id: string;
  /** Display name, e.g. "EDEKA". */
  title: string;
}

/** Only value in use today is 'flagged' (a likely-duplicate transaction
 * from a CSV import, kept in the ledger but marked for review) — kept as a
 * narrow union rather than a bare `string` so a typo can't silently create
 * a status nothing ever checks for. Absent/undefined means "normal". */
export type TransactionStatus = 'flagged';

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
   * (see infrastructure/utils/image.ts) before it ever reaches this object —
   * a `data:image/jpeg;base64,...` data URL, or null/omitted if none. */
  photo?: string | null;
  /** Free-form labels, e.g. ['imported'] for CSV-imported transactions.
   * Optional/backfillable — undefined/[] means no tags. */
  tags?: string[];
  /** See TransactionStatus. Optional/backfillable — undefined means
   * "normal", not "unknown". */
  status?: TransactionStatus;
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
   * dismissed (either choice). */
  hasSeenWelcome?: boolean;
  /** True while the currently-loaded data is the generated demo dataset and
   * the user hasn't yet said whether to keep or discard it. */
  isDemoData?: boolean;
  /** Symbol/code appended to every formatted amount, e.g. "€", "$", "CHF". */
  mainCurrency: string;
  /** An account id whose subtree marks "your own money" for display
   * purposes. See business/ledger/queries/transactionSign.ts. */
  baseAssetAccountId: string | null;
  /** accountId -> number of times that account's quick-filter chip has been
   * selected on the Transactions tab. */
  accountChipCounts?: Record<string, number>;
  /** Account new CSV-imported transactions land on when no "to account"
   * column is mapped and business/ledger's suggestToAccount can't
   * confidently guess one. */
  importFallbackAccountId?: string;
}

export interface LedgerData {
  accounts: Account[];
  transactions: Transaction[];
  groups: Group[];
  groupTransactions: GroupTransaction[];
  settings: Settings;
}

/** Payload shape used by the Add/Edit expense form — a transaction plus an
 * optional group link, which addTransaction/updateTransaction split apart
 * into `transactions` + `groupTransactions` on save. */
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
