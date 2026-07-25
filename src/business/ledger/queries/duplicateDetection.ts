// Pure query for the `ledger` Domain — powers the CSV-import feature's
// "flag likely duplicates" step (see queries/importPreview.ts and
// commands/importTransactions.ts). No repository dependency: the caller
// already has the transaction history in hand.
import type { Transaction } from '@/business/shared/models';

const DAY_MS = 24 * 60 * 60 * 1000;
// Money amounts are compared with a half-cent tolerance rather than exact
// equality — both sides of the comparison went through floating-point
// arithmetic (CSV `Number(...)` parsing, manual-entry `Number(...)`
// parsing) and 19.99 vs 19.990000000000002 shouldn't count as "not a
// match" just because of binary-float rounding. Still functionally "the
// exact same amount" for any currency this app deals in.
const AMOUNT_EPSILON = 0.005;

function daysApart(a: string, b: string): number {
  const da = new Date(a + 'T00:00:00').getTime();
  const db = new Date(b + 'T00:00:00').getTime();
  if (Number.isNaN(da) || Number.isNaN(db)) return Infinity;
  return Math.abs(da - db) / DAY_MS;
}

export interface IsLikelyDuplicateParams {
  /** Existing transaction history to check the candidate against. */
  transactions: Transaction[];
  /** Scopes the check to transactions that touch this account (either as
   * `from` or `to`) — an unrelated account happening to have a
   * same-amount, same-day transaction isn't evidence of anything. This is
   * always the account a CSV import is running against, not whichever
   * side of the candidate transaction it happens to land on — an income
   * row has the imported account as `to`, an expense row has it as
   * `from`, and either one should still be caught as a possible re-import
   * of the same statement. */
  accountId: string;
  /** Unsigned magnitude, same convention as Transaction.amount. */
  amount: number;
  /** ISO date string, YYYY-MM-DD. */
  date: string;
}

// A row counts as a likely duplicate of existing ledger content when some
// transaction already touching `accountId` has the same amount and a date
// within +-1 day — the exact rule requested for the CSV-import feature.
// Doesn't consider title at all: bank CSV titles are often reformatted
// (extra whitespace, truncated, all-caps) versus how the same transaction
// might have been typed in manually, so title similarity would be an
// unreliable filter here.
export function isLikelyDuplicate({
  transactions,
  accountId,
  amount,
  date
}: IsLikelyDuplicateParams): boolean {
  return transactions.some(
    t =>
      (t.from === accountId || t.to === accountId) &&
      Math.abs(t.amount - amount) < AMOUNT_EPSILON &&
      daysApart(t.date, date) <= 1
  );
}
