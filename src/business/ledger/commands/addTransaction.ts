// Command for the `ledger` Domain: add a transaction, and optionally a
// GroupTransaction link (a `budgeting` concern resolved implicitly here
// since both live in the same LedgerData tree — see
// ARCHITECTURE_GUIDELINES.md's note on cross-Domain reads/writes).
// Plain function: takes the current `LedgerData` and returns the next one.
// business/store/useLedgerStore.ts is the only caller — it reads `data`
// off itself, calls this, and `set()`s the result.
import type { LedgerData, TransactionFormPayload } from '@/business/shared/models';
import { nextId } from '@/business/shared/nextId';

export function addTransaction(current: LedgerData, payload: TransactionFormPayload): LedgerData {
  const { groupId, splits, ...txFields } = payload;
  const newId = nextId(current.transactions);
  const transactions = [...current.transactions, { ...txFields, id: newId }];
  const groupTransactions = groupId
    ? [
        ...current.groupTransactions,
        {
          id: nextId(current.groupTransactions),
          groupId,
          transactionId: newId,
          splits: splits || []
        }
      ]
    : current.groupTransactions;

  return { ...current, transactions, groupTransactions };
}
