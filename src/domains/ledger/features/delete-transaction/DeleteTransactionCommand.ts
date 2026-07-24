import type { Command } from '@/domains/shared/cqrs';

export const DELETE_TRANSACTION = 'ledger/deleteTransaction' as const;

export interface DeleteTransactionCommand extends Command<void> {
  type: typeof DELETE_TRANSACTION;
  id: number;
}

export function deleteTransactionCommand(id: number): DeleteTransactionCommand {
  return { type: DELETE_TRANSACTION, id };
}
