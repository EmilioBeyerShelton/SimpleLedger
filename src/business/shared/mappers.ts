// The Data Domain <-> Business Domain boundary. business/store/useLedgerStore.ts
// is the *only* caller of these — it's the one place the Business Domain
// talks to `@/data` (the Data Domain's PersistenceAdapter), and every
// value that crosses that boundary goes through one of these two
// functions rather than being forwarded as-is. See
// ARCHITECTURE_GUIDELINES.md's "Layer-owned types and the mapper chain".
//
// Field-by-field rather than a type cast: `Persisted*` and this Domain's
// own `LedgerData`/`Account`/... (models.ts) happen to have identical
// shapes today (see models.ts's own comment on why they're still two
// separate declarations), so this is a straightforward copy — but it's a
// real conversion, not `as unknown as LedgerData`, so the moment either
// side's shape actually diverges, this is the one place that has to
// change, and every Command/Query is insulated from that.
import type { PersistedLedgerData } from '@/data';
import type {
  LedgerData,
  Account,
  Transaction,
  Group,
  GroupTransaction,
  Split,
  Settings
} from './models';

function toBusinessAccount(a: PersistedLedgerData['accounts'][number]): Account {
  return { id: a.id, title: a.title };
}

function toPersistedAccount(a: Account): PersistedLedgerData['accounts'][number] {
  return { id: a.id, title: a.title };
}

function toBusinessTransaction(t: PersistedLedgerData['transactions'][number]): Transaction {
  return {
    id: t.id,
    date: t.date,
    title: t.title,
    amount: t.amount,
    from: t.from,
    to: t.to,
    photo: t.photo,
    tags: t.tags,
    status: t.status
  };
}

function toPersistedTransaction(t: Transaction): PersistedLedgerData['transactions'][number] {
  return {
    id: t.id,
    date: t.date,
    title: t.title,
    amount: t.amount,
    from: t.from,
    to: t.to,
    photo: t.photo,
    tags: t.tags,
    status: t.status
  };
}

function toBusinessSplit(
  s: PersistedLedgerData['groupTransactions'][number]['splits'][number]
): Split {
  return { member: s.member, amount: s.amount };
}

function toPersistedSplit(
  s: Split
): PersistedLedgerData['groupTransactions'][number]['splits'][number] {
  return { member: s.member, amount: s.amount };
}

function toBusinessGroup(g: PersistedLedgerData['groups'][number]): Group {
  return { id: g.id, name: g.name, members: g.members, budget: g.budget };
}

function toPersistedGroup(g: Group): PersistedLedgerData['groups'][number] {
  return { id: g.id, name: g.name, members: g.members, budget: g.budget };
}

function toBusinessGroupTransaction(
  gt: PersistedLedgerData['groupTransactions'][number]
): GroupTransaction {
  return {
    id: gt.id,
    groupId: gt.groupId,
    transactionId: gt.transactionId,
    splits: gt.splits.map(toBusinessSplit)
  };
}

function toPersistedGroupTransaction(
  gt: GroupTransaction
): PersistedLedgerData['groupTransactions'][number] {
  return {
    id: gt.id,
    groupId: gt.groupId,
    transactionId: gt.transactionId,
    splits: gt.splits.map(toPersistedSplit)
  };
}

function toBusinessSettings(s: PersistedLedgerData['settings']): Settings {
  return {
    defaultAccountId: s.defaultAccountId,
    hasSeenWelcome: s.hasSeenWelcome,
    isDemoData: s.isDemoData,
    mainCurrency: s.mainCurrency,
    baseAssetAccountId: s.baseAssetAccountId,
    accountChipCounts: s.accountChipCounts,
    importFallbackAccountId: s.importFallbackAccountId
  };
}

function toPersistedSettings(s: Settings): PersistedLedgerData['settings'] {
  return {
    defaultAccountId: s.defaultAccountId,
    hasSeenWelcome: s.hasSeenWelcome,
    isDemoData: s.isDemoData,
    mainCurrency: s.mainCurrency,
    baseAssetAccountId: s.baseAssetAccountId,
    accountChipCounts: s.accountChipCounts,
    importFallbackAccountId: s.importFallbackAccountId
  };
}

/** Converts what the Data Domain returned (from `loadInitial`,
 * `connectExisting`, `connectNew`, `reconnect`, or `normalize(generateDemoData())`)
 * into this Domain's own `LedgerData` Model. Called once, immediately,
 * anywhere business/store/useLedgerStore.ts receives a `PersistedLedgerData` —
 * never stored or passed around in its `Persisted*` shape. */
export function toBusinessLedgerData(data: PersistedLedgerData): LedgerData {
  return {
    accounts: data.accounts.map(toBusinessAccount),
    transactions: data.transactions.map(toBusinessTransaction),
    groups: data.groups.map(toBusinessGroup),
    groupTransactions: data.groupTransactions.map(toBusinessGroupTransaction),
    settings: toBusinessSettings(data.settings)
  };
}

/** The reverse conversion — called right before handing the current
 * `LedgerData` to any `@/data` adapter method (`persistLocal`,
 * `writeLinkedFile`, `downloadBackup`). */
export function toPersistedLedgerData(data: LedgerData): PersistedLedgerData {
  return {
    accounts: data.accounts.map(toPersistedAccount),
    transactions: data.transactions.map(toPersistedTransaction),
    groups: data.groups.map(toPersistedGroup),
    groupTransactions: data.groupTransactions.map(toPersistedGroupTransaction),
    settings: toPersistedSettings(data.settings)
  };
}
