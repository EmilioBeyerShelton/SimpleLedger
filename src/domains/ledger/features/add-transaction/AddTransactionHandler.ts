// CommandHandler for the `ledger` Domain's "add a transaction" Feature.
// Logic moved verbatim from useLedgerStore's old `addTransaction` method —
// splitting the payload into a Transaction plus an optional
// GroupTransaction join row is a `ledger`/`budgeting` cross-Domain concern
// resolved implicitly here via Data Domain entities (both live in the same
// LedgerData tree), per ARCHITECTURE_GUIDELINES.md's adaptation note #3.
import type { CommandOutcome } from '@/domains/shared/cqrs';
import type { LedgerData } from '@/types/ledger';
import { nextId } from '@/domains/shared/nextId';
import type { AddTransactionCommand } from './AddTransactionCommand';

export function addTransactionHandler(data: LedgerData, command: AddTransactionCommand): CommandOutcome<void> {
  const { groupId, splits, ...txFields } = command.payload;
  const newId = nextId(data.transactions);
  const transactions = [...data.transactions, { ...txFields, id: newId }];
  const groupTransactions = groupId
    ? [...data.groupTransactions, { id: nextId(data.groupTransactions), groupId, transactionId: newId, splits: splits || [] }]
    : data.groupTransactions;

  return { data: { ...data, transactions, groupTransactions }, result: undefined };
}
