// Business Domain Service for `ledger` — the double-entry balance math
// named explicitly as business logic by .claude/CLAUDE.md rule #3, moved
// here verbatim from the old lib/utils/ledger.ts. Only reachable from
// Presentation through the get-account-balance QueryHandler (see
// ../features/get-account-balance) — never imported directly by a page or
// component.
import type { Transaction } from '@/types/ledger';

// Simple double-entry balance: every transaction moves `amount` out of
// `from` and into `to`. An account's balance is the sum of everything
// that flowed in, minus everything that flowed out.
export function accountBalance(accountId: string, transactions: Transaction[]): number {
  let bal = 0;
  for (const t of transactions) {
    if (t.to === accountId) bal += t.amount;
    if (t.from === accountId) bal -= t.amount;
  }
  return bal;
}
