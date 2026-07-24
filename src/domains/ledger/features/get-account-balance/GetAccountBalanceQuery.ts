import type { Query } from '@/domains/shared/cqrs';

export const GET_ACCOUNT_BALANCE = 'ledger/getAccountBalance' as const;

export interface GetAccountBalanceQuery extends Query<number> {
  type: typeof GET_ACCOUNT_BALANCE;
  accountId: string;
}

export function getAccountBalanceQuery(accountId: string): GetAccountBalanceQuery {
  return { type: GET_ACCOUNT_BALANCE, accountId };
}
