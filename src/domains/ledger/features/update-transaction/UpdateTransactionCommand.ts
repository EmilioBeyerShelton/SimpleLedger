import type { Command } from '@/domains/shared/cqrs';
import type { TransactionFormPayload } from '@/types/ledger';

export const UPDATE_TRANSACTION = 'ledger/updateTransaction' as const;

export interface UpdateTransactionCommand extends Command<void> {
  type: typeof UPDATE_TRANSACTION;
  id: number;
  payload: TransactionFormPayload;
}

export function updateTransactionCommand(id: number, payload: TransactionFormPayload): UpdateTransactionCommand {
  return { type: UPDATE_TRANSACTION, id, payload };
}
