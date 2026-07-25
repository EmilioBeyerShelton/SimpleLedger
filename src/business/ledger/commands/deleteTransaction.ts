import type { LedgerData } from '@/business/shared/models';

export function deleteTransaction(current: LedgerData, id: number): LedgerData {
  return {
    ...current,
    transactions: current.transactions.filter(t => t.id !== id),
    groupTransactions: current.groupTransactions.filter(gt => gt.transactionId !== id)
  };
}
