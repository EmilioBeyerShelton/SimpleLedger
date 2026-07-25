// Business Domain Rule for `ledger` — an account can't be deleted while
// any transaction still references it. Extracted from the inline check
// `useLedgerStore.deleteAccount` used to do before this refactor; now the
// single place this invariant is enforced (see
// ../commands/deleteAccount.ts).
import type { Transaction } from '@/business/shared/models';

export function isAccountInUse(transactions: Transaction[], accountId: string): boolean {
  return transactions.some(t => t.from === accountId || t.to === accountId);
}
