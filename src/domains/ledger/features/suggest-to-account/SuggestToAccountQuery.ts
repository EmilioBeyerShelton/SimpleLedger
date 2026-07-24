import type { Query } from '@/domains/shared/cqrs';
import type { AccountSuggestion } from '../../services/classifyAccount';

export const SUGGEST_TO_ACCOUNT = 'ledger/suggestToAccount' as const;
export const RANK_TO_ACCOUNTS = 'ledger/rankToAccounts' as const;

export interface SuggestToAccountQuery extends Query<AccountSuggestion | null> {
  type: typeof SUGGEST_TO_ACCOUNT;
  title: string;
}

/** Dev-only: the full ranked list, not just the best-above-threshold
 * suggestion — see TransactionForm's classifier debug panel
 * (`import.meta.env.DEV`). */
export interface RankToAccountsQuery extends Query<AccountSuggestion[]> {
  type: typeof RANK_TO_ACCOUNTS;
  title: string;
}

export function suggestToAccountQuery(title: string): SuggestToAccountQuery {
  return { type: SUGGEST_TO_ACCOUNT, title };
}

export function rankToAccountsQuery(title: string): RankToAccountsQuery {
  return { type: RANK_TO_ACCOUNTS, title };
}
