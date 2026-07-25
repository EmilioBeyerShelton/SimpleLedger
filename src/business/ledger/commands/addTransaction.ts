// Command for the `ledger` Domain: add a transaction, and optionally a
// GroupTransaction link (a `budgeting` concern resolved implicitly here
// since both live in the same LedgerData tree — see
// ARCHITECTURE_GUIDELINES.md's note on cross-Domain reads/writes).
// Needs the Repository injected (it both reads current data and writes
// the result), so it's exposed as a factory — see that file's own
// comment for why. `useLedgerStore` calls this factory once and exposes
// the returned function directly as `addTransaction`.
import type { Repository } from '@/business/shared/repository';
import type { TransactionFormPayload } from '@/business/shared/models';
import { nextId } from '@/business/shared/nextId';

export function createAddTransaction(repo: Repository) {
  return function addTransaction(payload: TransactionFormPayload): void {
    const data = repo.getData();
    const { groupId, splits, ...txFields } = payload;
    const newId = nextId(data.transactions);
    const transactions = [...data.transactions, { ...txFields, id: newId }];
    const groupTransactions = groupId
      ? [
          ...data.groupTransactions,
          {
            id: nextId(data.groupTransactions),
            groupId,
            transactionId: newId,
            splits: splits || []
          }
        ]
      : data.groupTransactions;

    repo.setData({ ...data, transactions, groupTransactions });
  };
}
