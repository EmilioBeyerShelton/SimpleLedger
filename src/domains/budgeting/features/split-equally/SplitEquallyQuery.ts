import type { Query } from '@/domains/shared/cqrs';
import type { Split } from '@/types/ledger';

export const SPLIT_EQUALLY = 'budgeting/splitEqually' as const;

export interface SplitEquallyQuery extends Query<Split[]> {
  type: typeof SPLIT_EQUALLY;
  amount: number;
  members: string[];
}

export function splitEquallyQuery(amount: number, members: string[]): SplitEquallyQuery {
  return { type: SPLIT_EQUALLY, amount, members };
}
