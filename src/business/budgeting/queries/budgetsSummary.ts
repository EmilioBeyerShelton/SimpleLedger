// Pure query — no repository dependency. BudgetsPage already holds
// `data.groups`/`data.groupTransactions`/`data.transactions`, so they're
// passed straight in.
import type { Group, GroupTransaction, Transaction } from '@/business/shared/models';

function groupMemberTotals(
  group: Group,
  groupTransactions: GroupTransaction[]
): Record<string, number> {
  const totals: Record<string, number> = {};
  group.members.forEach(m => {
    totals[m] = 0;
  });
  groupTransactions
    .filter(gt => gt.groupId === group.id && Array.isArray(gt.splits))
    .forEach(gt => {
      gt.splits.forEach(s => {
        totals[s.member] = (totals[s.member] || 0) + s.amount;
      });
    });
  return totals;
}

function groupSpent(
  groupId: number,
  groupTransactions: GroupTransaction[],
  transactions: Transaction[]
): number {
  const txIds = new Set(
    groupTransactions.filter(gt => gt.groupId === groupId).map(gt => gt.transactionId)
  );
  if (!txIds.size) return 0;
  return transactions.filter(t => txIds.has(t.id)).reduce((s, t) => s + t.amount, 0);
}

function groupTransactionList(
  groupId: number,
  groupTransactions: GroupTransaction[],
  transactions: Transaction[]
): Transaction[] {
  const txIds = new Set(
    groupTransactions.filter(gt => gt.groupId === groupId).map(gt => gt.transactionId)
  );
  return transactions
    .filter(t => txIds.has(t.id))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export interface GetBudgetsSummaryParams {
  groups: Group[];
  groupTransactions: GroupTransaction[];
  transactions: Transaction[];
}

export interface BudgetSummary {
  group: Group;
  totals: Record<string, number>;
  spent: number;
  transactions: Transaction[];
}

export function getBudgetsSummary({
  groups,
  groupTransactions,
  transactions
}: GetBudgetsSummaryParams): BudgetSummary[] {
  return groups.map(group => ({
    group,
    totals: groupMemberTotals(group, groupTransactions),
    spent: groupSpent(group.id, groupTransactions, transactions),
    transactions: groupTransactionList(group.id, groupTransactions, transactions)
  }));
}
