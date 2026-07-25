import type { LedgerData, TransactionFormPayload } from '@/business/shared/models';
import { nextId } from '@/business/shared/nextId';

export interface UpdateTransactionParams {
  id: number;
  payload: TransactionFormPayload;
}

export function updateTransaction(
  current: LedgerData,
  { id, payload }: UpdateTransactionParams
): LedgerData {
  const { groupId, splits, ...txFields } = payload;

  const transactions = current.transactions.map(t => (t.id === id ? { ...t, ...txFields } : t));
  const remaining = current.groupTransactions.filter(gt => gt.transactionId !== id);
  const groupTransactions = groupId
    ? [...remaining, { id: nextId(remaining), groupId, transactionId: id, splits: splits || [] }]
    : remaining;

  return { ...current, transactions, groupTransactions };
}
