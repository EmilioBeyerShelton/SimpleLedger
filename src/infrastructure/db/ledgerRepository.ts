// The shared read/write layer every adapter's SqlExecutor drives — reads
// and writes through drizzle-orm's query builder (see drizzleExecutor.ts)
// instead of hand-written SQL strings, so this is the one place that
// knows how a DbLedgerData object maps onto the six tables in
// drizzleSchema.ts. Schema creation itself now lives in
// src/infrastructure/db/migrations/runner.ts — this file assumes the schema already
// exists (every adapter calls runMigrations() before ever calling
// readLedgerData()/writeLedgerData() — see web.ts/capacitor.ts/main.cjs).
//
// Writes are incremental when a `previous` DbLedgerData is supplied: each
// table is diffed (see diff.ts) and only the rows that actually changed
// get INSERT/UPDATE/DELETE'd, all inside one transaction. Without a
// `previous` (loading a linked file, restoring a backup, connecting to a
// different database — anywhere the *entire* dataset is being replaced
// wholesale, not incrementally edited), this falls back to the old
// delete-everything-then-reinsert-everything strategy, which is the
// correct behavior for a wholesale replacement, not just a fallback.
// See ARCHITECTURE.md ("Persistence layer: SQLite").
import { eq } from 'drizzle-orm';
import type { DbLedgerData, DbSettings } from './ledgerTypes';
import type { SqlExecutor } from './sqlExecutor';
import { createDrizzleDb, type DrizzleDb } from './drizzleExecutor';
import {
  accounts,
  transactions,
  groups,
  groupTransactions,
  splits,
  settings
} from './drizzleSchema';
import {
  accountsToRows,
  rowsToAccounts,
  transactionsToRows,
  rowsToTransactions,
  groupsToRows,
  rowsToGroups,
  groupTransactionsToRows,
  rowsToGroupTransactions,
  settingsToRows,
  rowsToSettings,
  type SplitRow
} from './mapping';
import { diffRows, shallowRowEqual, groupBy } from './diff';

export async function readLedgerData(exec: SqlExecutor): Promise<DbLedgerData> {
  const db = createDrizzleDb(exec);
  const [accountRows, transactionRows, groupRows, gtRows, splitRows, settingRows] =
    await Promise.all([
      db.select().from(accounts),
      db.select().from(transactions),
      db.select().from(groups),
      db.select().from(groupTransactions),
      db.select().from(splits),
      db.select().from(settings)
    ]);

  // Deliberately NOT wrapped in ensureImportFallbackAccount here — this
  // function's raw "what's actually in the DB right now" result is also
  // how callers (e.g. WebPersistenceAdapter.loadInitial) detect a
  // genuinely empty database to decide whether to bootstrap defaultData()
  // at all; injecting an extra account here would make that check always
  // see a non-empty account list and skip bootstrapping the *other*
  // default accounts. The guarantee is applied once, at the point data
  // actually becomes "the app's current state" — see useLedgerStore.ts's
  // init()/connectExisting()/connectNew()/reconnect().
  return {
    accounts: rowsToAccounts(accountRows),
    transactions: rowsToTransactions(transactionRows),
    groups: rowsToGroups(groupRows),
    groupTransactions: rowsToGroupTransactions(gtRows, splitRows),
    settings: rowsToSettings(settingRows)
  };
}

export async function writeLedgerData(
  exec: SqlExecutor,
  data: DbLedgerData,
  previous?: DbLedgerData
): Promise<void> {
  const db = createDrizzleDb(exec);
  if (!previous) {
    await writeLedgerDataFullReplace(db, data);
    return;
  }
  await writeLedgerDataIncremental(db, previous, data);
}

async function writeLedgerDataFullReplace(db: DrizzleDb, data: DbLedgerData): Promise<void> {
  const accountRows = accountsToRows(data.accounts);
  const transactionRows = transactionsToRows(data.transactions);
  const groupRows = groupsToRows(data.groups);
  const { gt: gtRows, splits: splitRows } = groupTransactionsToRows(data.groupTransactions);
  const settingRows = settingsToRows(data.settings);

  await db.transaction(async tx => {
    // Child-to-parent order, respecting the foreign keys in
    // drizzleSchema.ts.
    await tx.delete(splits);
    await tx.delete(groupTransactions);
    await tx.delete(groups);
    await tx.delete(transactions);
    await tx.delete(accounts);
    await tx.delete(settings);

    if (accountRows.length) await tx.insert(accounts).values(accountRows);
    if (transactionRows.length) await tx.insert(transactions).values(transactionRows);
    if (groupRows.length) await tx.insert(groups).values(groupRows);
    if (gtRows.length) await tx.insert(groupTransactions).values(gtRows);
    if (splitRows.length) await tx.insert(splits).values(splitRows);
    if (settingRows.length) await tx.insert(settings).values(settingRows);
  });
}

function splitsEqual(a: SplitRow[], b: SplitRow[]): boolean {
  if (a.length !== b.length) return false;
  const sort = (rows: SplitRow[]) => [...rows].sort((x, y) => x.member.localeCompare(y.member));
  const sa = sort(a);
  const sb = sort(b);
  return sa.every((row, i) => row.member === sb[i].member && row.amount === sb[i].amount);
}

async function writeLedgerDataIncremental(
  db: DrizzleDb,
  previous: DbLedgerData,
  next: DbLedgerData
): Promise<void> {
  await db.transaction(async tx => {
    // ---- accounts ----
    const accountDiff = diffRows(
      accountsToRows(previous.accounts),
      accountsToRows(next.accounts),
      r => r.id,
      shallowRowEqual
    );
    for (const row of accountDiff.toDelete)
      await tx.delete(accounts).where(eq(accounts.id, row.id));
    if (accountDiff.toInsert.length) await tx.insert(accounts).values(accountDiff.toInsert);
    for (const row of accountDiff.toUpdate) {
      await tx.update(accounts).set(row).where(eq(accounts.id, row.id));
    }

    // ---- transactions ----
    const txDiff = diffRows(
      transactionsToRows(previous.transactions),
      transactionsToRows(next.transactions),
      r => r.id,
      shallowRowEqual
    );
    for (const row of txDiff.toDelete)
      await tx.delete(transactions).where(eq(transactions.id, row.id));
    if (txDiff.toInsert.length) await tx.insert(transactions).values(txDiff.toInsert);
    for (const row of txDiff.toUpdate) {
      await tx.update(transactions).set(row).where(eq(transactions.id, row.id));
    }

    // ---- groups ----
    const groupDiff = diffRows(
      groupsToRows(previous.groups),
      groupsToRows(next.groups),
      r => r.id,
      shallowRowEqual
    );
    for (const row of groupDiff.toDelete) await tx.delete(groups).where(eq(groups.id, row.id));
    if (groupDiff.toInsert.length) await tx.insert(groups).values(groupDiff.toInsert);
    for (const row of groupDiff.toUpdate) {
      await tx.update(groups).set(row).where(eq(groups.id, row.id));
    }

    // ---- group_transactions + splits ----
    const prevGt = groupTransactionsToRows(previous.groupTransactions);
    const nextGt = groupTransactionsToRows(next.groupTransactions);
    const gtDiff = diffRows(prevGt.gt, nextGt.gt, r => r.id, shallowRowEqual);

    for (const row of gtDiff.toDelete) {
      await tx.delete(splits).where(eq(splits.groupTransactionId, row.id));
      await tx.delete(groupTransactions).where(eq(groupTransactions.id, row.id));
    }
    if (gtDiff.toInsert.length) await tx.insert(groupTransactions).values(gtDiff.toInsert);
    for (const row of gtDiff.toUpdate) {
      await tx.update(groupTransactions).set(row).where(eq(groupTransactions.id, row.id));
    }

    // Splits have no id of their own — they're owned by their
    // group_transaction. Re-syncing per-GT (delete+reinsert that GT's
    // rows) rather than diffing individual split rows keeps this simple
    // and correct; the row count per GT is tiny (one per group member),
    // so there's no real cost to it. Only touches a GT whose splits
    // actually differ, or whose GT row was itself inserted/updated —
    // an unrelated group transaction with unchanged splits triggers zero
    // writes here.
    const prevSplitsByGt = groupBy(prevGt.splits, s => s.groupTransactionId);
    const nextSplitsByGt = groupBy(nextGt.splits, s => s.groupTransactionId);
    const deletedGtIds = new Set(gtDiff.toDelete.map(r => r.id));
    const touchedGtIds = new Set([...gtDiff.toInsert, ...gtDiff.toUpdate].map(r => r.id));
    const allGtIds = new Set([...prevSplitsByGt.keys(), ...nextSplitsByGt.keys()]);
    for (const gtId of allGtIds) {
      if (deletedGtIds.has(gtId)) continue; // splits already deleted above
      const prevSplitRows = prevSplitsByGt.get(gtId) ?? [];
      const nextSplitRows = nextSplitsByGt.get(gtId) ?? [];
      if (!touchedGtIds.has(gtId) && splitsEqual(prevSplitRows, nextSplitRows)) continue;
      await tx.delete(splits).where(eq(splits.groupTransactionId, gtId));
      if (nextSplitRows.length) await tx.insert(splits).values(nextSplitRows);
    }

    // ---- settings ----
    await syncSettings(tx, previous.settings, next.settings);
  });
}

async function syncSettings(
  tx: Parameters<Parameters<DrizzleDb['transaction']>[0]>[0],
  previous: DbSettings,
  next: DbSettings
): Promise<void> {
  const settingsDiff = diffRows(
    settingsToRows(previous),
    settingsToRows(next),
    r => r.key,
    shallowRowEqual
  );
  for (const row of settingsDiff.toDelete)
    await tx.delete(settings).where(eq(settings.key, row.key));
  if (settingsDiff.toInsert.length) await tx.insert(settings).values(settingsDiff.toInsert);
  for (const row of settingsDiff.toUpdate) {
    await tx.update(settings).set(row).where(eq(settings.key, row.key));
  }
}
