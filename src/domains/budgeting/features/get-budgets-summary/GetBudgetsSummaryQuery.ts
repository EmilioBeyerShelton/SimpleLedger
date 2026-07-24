import type { Query } from '@/domains/shared/cqrs';
import type { Group, Transaction } from '@/types/ledger';

export const GET_BUDGETS_SUMMARY = 'budgeting/getBudgetsSummary' as const;

export interface BudgetSummary {
  group: Group;
  totals: Record<string, number>;
  spent: number;
  transactions: Transaction[];
}

export interface GetBudgetsSummaryQuery extends Query<BudgetSummary[]> {
  type: typeof GET_BUDGETS_SUMMARY;
}

export function getBudgetsSummaryQuery(): GetBudgetsSummaryQuery {
  return { type: GET_BUDGETS_SUMMARY };
}
