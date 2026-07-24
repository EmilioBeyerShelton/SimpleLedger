import type { CommandOutcome } from '@/domains/shared/cqrs';
import type { LedgerData } from '@/types/ledger';
import { nextId } from '@/domains/shared/nextId';
import type { UpdateTransactionCommand } from './UpdateTransactionCommand';

export function updateTransactionHandler(data: LedgerData, command: UpdateTransactionCommand): CommandOutcome<void> {
  const { id } = command;
  const { groupId, splits, ...txFields } = command.payload;

  const transactions = data.transactions.map(t => (t.id === id ? { ...t, ...txFields } : t));
  const remaining = data.groupTransactions.filter(gt => gt.transactionId !== id);
  const groupTransactions = groupId
    ? [...remaining, { id: nextId(remaining), groupId, transactionId: id, splits: splits || [] }]
    : remaining;

  return { data: { ...data, transactions, groupTransactions }, result: undefined };
}
