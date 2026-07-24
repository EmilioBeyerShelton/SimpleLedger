import type { Command } from '@/domains/shared/cqrs';
import type { TransactionFormPayload } from '@/types/ledger';

export const ADD_TRANSACTION = 'ledger/addTransaction' as const;

export interface AddTransactionCommand extends Command<void> {
  type: typeof ADD_TRANSACTION;
  payload: TransactionFormPayload;
}

export function addTransactionCommand(payload: TransactionFormPayload): AddTransactionCommand {
  return { type: ADD_TRANSACTION, payload };
}
