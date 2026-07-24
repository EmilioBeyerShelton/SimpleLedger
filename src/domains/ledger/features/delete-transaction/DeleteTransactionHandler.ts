import type { CommandOutcome } from '@/domains/shared/cqrs';
import type { LedgerData } from '@/types/ledger';
import type { DeleteTransactionCommand } from './DeleteTransactionCommand';

export function deleteTransactionHandler(data: LedgerData, command: DeleteTransactionCommand): CommandOutcome<void> {
  return {
    data: {
      ...data,
      transactions: data.transactions.filter(t => t.id !== command.id),
      groupTransactions: data.groupTransactions.filter(gt => gt.transactionId !== command.id)
    },
    result: undefined
  };
}
