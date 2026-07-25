// Pure query — no repository dependency, no factory needed. Presentation
// already holds `data.transactions` (it's on the store's `data` field
// every page selects), so it's passed straight in rather than fetched
// through anything. Business logic named explicitly in .claude/CLAUDE.md
// rule #3.
import type { Transaction } from '@/business/shared/models';

export interface GetAccountBalanceParams {
  accountId: string;
  transactions: Transaction[];
}

// Simple double-entry balance: every transaction moves `amount` out of
// `from` and into `to`. An account's balance is the sum of everything
// that flowed in, minus everything that flowed out.
export function getAccountBalance({ accountId, transactions }: GetAccountBalanceParams): number {
  let bal = 0;
  for (const t of transactions) {
    if (t.to === accountId) bal += t.amount;
    if (t.from === accountId) bal -= t.amount;
  }
  return bal;
}
