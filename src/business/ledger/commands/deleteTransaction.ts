import type { Repository } from '@/business/shared/repository';

export function createDeleteTransaction(repo: Repository) {
  return function deleteTransaction(id: number): void {
    const data = repo.getData();
    repo.setData({
      ...data,
      transactions: data.transactions.filter(t => t.id !== id),
      groupTransactions: data.groupTransactions.filter(gt => gt.transactionId !== id)
    });
  };
}
