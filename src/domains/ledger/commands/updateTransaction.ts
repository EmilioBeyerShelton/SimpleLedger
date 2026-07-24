import type { Repository } from '@/domains/shared/repository';
import type { TransactionFormPayload } from '@/types/ledger';
import { nextId } from '@/domains/shared/nextId';

export interface UpdateTransactionParams {
  id: number;
  payload: TransactionFormPayload;
}

export function createUpdateTransaction(repo: Repository) {
  return function updateTransaction({ id, payload }: UpdateTransactionParams): void {
    const data = repo.getData();
    const { groupId, splits, ...txFields } = payload;

    const transactions = data.transactions.map(t => (t.id === id ? { ...t, ...txFields } : t));
    const remaining = data.groupTransactions.filter(gt => gt.transactionId !== id);
    const groupTransactions = groupId
      ? [...remaining, { id: nextId(remaining), groupId, transactionId: id, splits: splits || [] }]
      : remaining;

    repo.setData({ ...data, transactions, groupTransactions });
  };
}
