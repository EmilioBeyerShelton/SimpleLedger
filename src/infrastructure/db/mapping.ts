// DbLedgerData <-> flat SQL row shapes. Pure data transforms, no I/O — kept
// separate from ledgerRepository.ts so they're easy to unit test and reuse
// (e.g. a future export-to-CSV feature could read straight off these row
// shapes instead of the nested DbLedgerData tree).
//
// Row types are inferred straight from drizzleSchema.ts (Drizzle's
// `$inferSelect`/`$inferInsert`) rather than hand-declared here — this
// used to be a separate, manually-kept-in-sync set of interfaces; now
// there's exactly one place (drizzleSchema.ts) that knows the table
// shapes, and these types just reflect it. Note the field names are
// therefore the schema's camelCase JS names (`fromAccount`,
// `groupTransactionId`, ...), not the snake_case SQL column names.
//
// `ensureImportFallbackAccount` used to live here too; it moved to
// src/data/dataGuards.ts because it's a Data Domain-level invariant over
// the *whole* persisted dataset (called from both data/normalize.ts and
// business/store/useLedgerStore.ts), not a row-shape transform — keeping
// it here would have made the Business layer reach past the Data layer
// straight into Infrastructure to get it. See that file's own comment.
import type {
  DbLedgerData,
  DbAccount,
  DbTransaction,
  DbGroup,
  DbGroupTransaction
} from './ledgerTypes';
import type {
  accounts,
  transactions,
  groups,
  groupTransactions,
  splits,
  settings
} from './drizzleSchema';

export const DEFAULT_IMPORT_FALLBACK_ACCOUNT_ID = 'expenses.imported_expense';

export type AccountRow = typeof accounts.$inferSelect;
export type TransactionRow = typeof transactions.$inferSelect;
export type GroupRow = typeof groups.$inferSelect;
export type GroupTransactionRow = typeof groupTransactions.$inferSelect;
export type SplitRow = typeof splits.$inferSelect;
export type SettingRow = typeof settings.$inferSelect;

export function accountsToRows(accountList: DbAccount[]): AccountRow[] {
  return accountList.map(a => ({ id: a.id, title: a.title }));
}

export function rowsToAccounts(rows: AccountRow[]): DbAccount[] {
  return rows.map(r => ({ id: r.id, title: r.title }));
}

export function transactionsToRows(transactionList: DbTransaction[]): TransactionRow[] {
  return transactionList.map(t => ({
    id: t.id,
    date: t.date,
    title: t.title,
    amount: t.amount,
    fromAccount: t.from,
    toAccount: t.to,
    photo: t.photo ?? null,
    tags: t.tags && t.tags.length ? JSON.stringify(t.tags) : null,
    status: t.status ?? null
  }));
}

export function rowsToTransactions(rows: TransactionRow[]): DbTransaction[] {
  return rows.map(r => ({
    id: r.id,
    date: r.date,
    title: r.title,
    amount: r.amount,
    from: r.fromAccount,
    to: r.toAccount,
    photo: r.photo ?? null,
    tags: safeParseTags(r.tags),
    status: r.status === 'flagged' ? 'flagged' : undefined
  }));
}

function safeParseTags(raw: string | null): string[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return undefined;
    const tags = parsed.map(String).filter(Boolean);
    return tags.length ? tags : undefined;
  } catch {
    return undefined;
  }
}

export function groupsToRows(groupList: DbGroup[]): GroupRow[] {
  return groupList.map(g => ({
    id: g.id,
    name: g.name,
    members: JSON.stringify(g.members),
    budget: g.budget
  }));
}

export function rowsToGroups(rows: GroupRow[]): DbGroup[] {
  return rows.map(r => ({
    id: r.id,
    name: r.name,
    members: safeParseMembers(r.members),
    budget: r.budget
  }));
}

function safeParseMembers(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function groupTransactionsToRows(gts: DbGroupTransaction[]): {
  gt: GroupTransactionRow[];
  splits: SplitRow[];
} {
  const gt: GroupTransactionRow[] = [];
  const splitRows: SplitRow[] = [];
  gts.forEach(g => {
    gt.push({ id: g.id, groupId: g.groupId, transactionId: g.transactionId });
    g.splits.forEach(s =>
      splitRows.push({ groupTransactionId: g.id, member: s.member, amount: s.amount })
    );
  });
  return { gt, splits: splitRows };
}

export function rowsToGroupTransactions(
  gtRows: GroupTransactionRow[],
  splitRows: SplitRow[]
): DbGroupTransaction[] {
  const splitsByGtId = new Map<number, { member: string; amount: number }[]>();
  splitRows.forEach(s => {
    const list = splitsByGtId.get(s.groupTransactionId) ?? [];
    list.push({ member: s.member, amount: s.amount });
    splitsByGtId.set(s.groupTransactionId, list);
  });
  return gtRows.map(r => ({
    id: r.id,
    groupId: r.groupId,
    transactionId: r.transactionId,
    splits: splitsByGtId.get(r.id) ?? []
  }));
}

export function settingsToRows(ledgerSettings: DbLedgerData['settings']): SettingRow[] {
  return [
    { key: 'defaultAccountId', value: ledgerSettings.defaultAccountId },
    { key: 'hasSeenWelcome', value: ledgerSettings.hasSeenWelcome ? '1' : '0' },
    { key: 'isDemoData', value: ledgerSettings.isDemoData ? '1' : '0' },
    { key: 'mainCurrency', value: ledgerSettings.mainCurrency },
    { key: 'baseAssetAccountId', value: ledgerSettings.baseAssetAccountId },
    { key: 'accountChipCounts', value: JSON.stringify(ledgerSettings.accountChipCounts ?? {}) },
    { key: 'importFallbackAccountId', value: ledgerSettings.importFallbackAccountId ?? null }
  ];
}

function safeParseAccountChipCounts(raw: string | undefined): Record<string, number> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const n = Number(value);
      if (Number.isFinite(n) && n > 0) out[key] = n;
    }
    return out;
  } catch {
    return {};
  }
}

export function rowsToSettings(rows: SettingRow[]): DbLedgerData['settings'] {
  const byKey = new Map(rows.map(r => [r.key, r.value]));
  // `hasSeenWelcome` didn't exist as a settings key before this feature —
  // a row missing entirely means "this database predates the welcome
  // prompt", which is existing content, not a fresh install, so default
  // to true (already seen) rather than resurfacing the prompt for
  // everyone upgrading. A genuinely new database always writes an
  // explicit '0' row up front (see defaultData()/loadInitial()), so that
  // case is never ambiguous.
  return {
    defaultAccountId: byKey.get('defaultAccountId') ?? null,
    hasSeenWelcome: byKey.has('hasSeenWelcome') ? byKey.get('hasSeenWelcome') === '1' : true,
    isDemoData: byKey.get('isDemoData') === '1',
    mainCurrency: byKey.get('mainCurrency') || '€',
    baseAssetAccountId: byKey.get('baseAssetAccountId') ?? null,
    accountChipCounts: safeParseAccountChipCounts(byKey.get('accountChipCounts') ?? undefined),
    importFallbackAccountId:
      byKey.get('importFallbackAccountId') || DEFAULT_IMPORT_FALLBACK_ACCOUNT_ID
  };
}
