// LedgerData <-> flat SQL row shapes. Pure data transforms, no I/O — kept
// separate from ledgerRepository.ts so they're easy to unit test and reuse
// (e.g. a future export-to-CSV feature could read straight off these row
// shapes instead of the nested LedgerData tree).
import type { LedgerData, Account, Transaction, Group, GroupTransaction } from '@/types/ledger';

export const DEFAULT_IMPORT_FALLBACK_ACCOUNT_ID = 'expenses.imported_expense';

export interface AccountRow {
  id: string;
  title: string;
}
export interface TransactionRow {
  id: number;
  date: string;
  title: string;
  amount: number;
  from_account: string;
  to_account: string;
  photo: string | null;
  tags: string | null;
  status: string | null;
}
export interface GroupRow {
  id: number;
  name: string;
  members: string;
  budget: number | null;
}
export interface GroupTransactionRow {
  id: number;
  group_id: number;
  transaction_id: number;
}
export interface SplitRow {
  group_transaction_id: number;
  member: string;
  amount: number;
}
export interface SettingRow {
  key: string;
  value: string | null;
}

export function accountsToRows(accounts: Account[]): AccountRow[] {
  return accounts.map(a => ({ id: a.id, title: a.title }));
}

export function rowsToAccounts(rows: AccountRow[]): Account[] {
  return rows.map(r => ({ id: r.id, title: r.title }));
}

export function transactionsToRows(transactions: Transaction[]): TransactionRow[] {
  return transactions.map(t => ({
    id: t.id,
    date: t.date,
    title: t.title,
    amount: t.amount,
    from_account: t.from,
    to_account: t.to,
    photo: t.photo ?? null,
    tags: t.tags && t.tags.length ? JSON.stringify(t.tags) : null,
    status: t.status ?? null
  }));
}

export function rowsToTransactions(rows: TransactionRow[]): Transaction[] {
  return rows.map(r => ({
    id: r.id,
    date: r.date,
    title: r.title,
    amount: r.amount,
    from: r.from_account,
    to: r.to_account,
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

export function groupsToRows(groups: Group[]): GroupRow[] {
  return groups.map(g => ({
    id: g.id,
    name: g.name,
    members: JSON.stringify(g.members),
    budget: g.budget
  }));
}

export function rowsToGroups(rows: GroupRow[]): Group[] {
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

export function groupTransactionsToRows(gts: GroupTransaction[]): {
  gt: GroupTransactionRow[];
  splits: SplitRow[];
} {
  const gt: GroupTransactionRow[] = [];
  const splits: SplitRow[] = [];
  gts.forEach(g => {
    gt.push({ id: g.id, group_id: g.groupId, transaction_id: g.transactionId });
    g.splits.forEach(s =>
      splits.push({ group_transaction_id: g.id, member: s.member, amount: s.amount })
    );
  });
  return { gt, splits };
}

export function rowsToGroupTransactions(
  gtRows: GroupTransactionRow[],
  splitRows: SplitRow[]
): GroupTransaction[] {
  const splitsByGtId = new Map<number, { member: string; amount: number }[]>();
  splitRows.forEach(s => {
    const list = splitsByGtId.get(s.group_transaction_id) ?? [];
    list.push({ member: s.member, amount: s.amount });
    splitsByGtId.set(s.group_transaction_id, list);
  });
  return gtRows.map(r => ({
    id: r.id,
    groupId: r.group_id,
    transactionId: r.transaction_id,
    splits: splitsByGtId.get(r.id) ?? []
  }));
}

export function settingsToRows(settings: LedgerData['settings']): SettingRow[] {
  return [
    { key: 'defaultAccountId', value: settings.defaultAccountId },
    { key: 'hasSeenWelcome', value: settings.hasSeenWelcome ? '1' : '0' },
    { key: 'isDemoData', value: settings.isDemoData ? '1' : '0' },
    { key: 'mainCurrency', value: settings.mainCurrency },
    { key: 'baseAssetAccountId', value: settings.baseAssetAccountId },
    { key: 'accountChipCounts', value: JSON.stringify(settings.accountChipCounts ?? {}) },
    { key: 'importFallbackAccountId', value: settings.importFallbackAccountId ?? null }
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

export function rowsToSettings(rows: SettingRow[]): LedgerData['settings'] {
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

// Last path segment, title-cased, as a display name for an account this
// module has to conjure up on someone's behalf — see
// ensureImportFallbackAccount below. E.g. "expenses.imported_expense" ->
// "Imported expense".
function titleFromPathSegment(path: string): string {
  const last = path.split('.').pop() || path;
  const words = last.split('_').filter(Boolean);
  if (!words.length) return 'Imported';
  return words.map((w, i) => (i === 0 ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
}

// The CSV-import feature (src/domains/ledger/commands/importTransactions.ts)
// writes real transactions.to/from references to
// settings.importFallbackAccountId, so it has to actually exist as an
// Account — every other reader (AccountPicker, balance queries, ...)
// assumes an id it sees on a transaction is also in `accounts`. A brand
// new database gets it from defaultData() in lib/persistence/normalize.ts;
// this is the equivalent guarantee for every *other* read path (a
// database that predates this feature, restored backups, etc.) — called
// from ledgerRepository.ts's readLedgerData() and (with its own JS copy,
// see electron/main.cjs) from readLedgerDataFromDb(), plus
// lib/persistence/normalize.ts's normalize() for the JSON-backup-restore
// path, so every adapter ends up with the same guarantee regardless of
// which of those three read paths it went through.
export function ensureImportFallbackAccount(data: LedgerData): LedgerData {
  const id = data.settings.importFallbackAccountId || DEFAULT_IMPORT_FALLBACK_ACCOUNT_ID;
  if (data.accounts.some(a => a.id === id)) {
    return data.settings.importFallbackAccountId === id
      ? data
      : { ...data, settings: { ...data.settings, importFallbackAccountId: id } };
  }
  return {
    ...data,
    accounts: [...data.accounts, { id, title: titleFromPathSegment(id) }],
    settings: { ...data.settings, importFallbackAccountId: id }
  };
}
