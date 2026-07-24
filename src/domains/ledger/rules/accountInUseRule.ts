// Business Domain Rule for `ledger` — an account can't be deleted while
// any transaction still references it. Extracted from the inline check
// `useLedgerStore.deleteAccount` used to do before this refactor; now the
// single place this invariant is enforced (see
// ../features/delete-account/DeleteAccountHandler.ts).
import type { Transaction } from '@/types/ledger';

export function isAccountInUse(transactions: Transaction[], accountId: string): boolean {
  return transactions.some(t => t.from === accountId || t.to === accountId);
}
