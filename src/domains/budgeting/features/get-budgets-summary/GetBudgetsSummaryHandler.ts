import type { LedgerData } from '@/types/ledger';
import { groupMemberTotals, groupSpent, groupTransactionList } from '../../services/splitService';
import type { GetBudgetsSummaryQuery, BudgetSummary } from './GetBudgetsSummaryQuery';

export function getBudgetsSummaryHandler(data: LedgerData, _query: GetBudgetsSummaryQuery): BudgetSummary[] {
  return data.groups.map(group => ({
    group,
    totals: groupMemberTotals(group, data.groupTransactions),
    spent: groupSpent(group.id, data.groupTransactions, data.transactions),
    transactions: groupTransactionList(group.id, data.groupTransactions, data.transactions)
  }));
}
