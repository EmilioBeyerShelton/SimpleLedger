import type { Query } from '@/domains/shared/cqrs';

export const SUGGEST_ACCOUNT_PATH = 'ledger/suggestAccountPath' as const;

export interface SuggestAccountPathQuery extends Query<string[]> {
  type: typeof SUGGEST_ACCOUNT_PATH;
  input: string;
}

export function suggestAccountPathQuery(input: string): SuggestAccountPathQuery {
  return { type: SUGGEST_ACCOUNT_PATH, input };
}
