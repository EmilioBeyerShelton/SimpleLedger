// Business Domain repository port for `ledger`. See
// ARCHITECTURE_GUIDELINES.md's adaptation note #2: because the whole
// LedgerData tree is always resident in memory (full-replace writes, rule
// #10), this repository is a synchronous view over the tree a Command/
// QueryHandler was already handed — it never issues its own SQL or talks
// to a PersistenceAdapter itself. Actual persistence still happens exactly
// where it always has: `useLedgerStore`'s `mutate()` calling into
// `PersistenceAdapter` after a Handler returns its next `LedgerData`.
import type { Account, Transaction } from '@/types/ledger';
import type { LedgerData } from '@/types/ledger';

export interface LedgerRepository {
  getAccounts(): Account[];
  getAccount(id: string): Account | undefined;
  getTransactions(): Transaction[];
}

export function createLedgerRepository(data: LedgerData): LedgerRepository {
  return {
    getAccounts: () => data.accounts,
    getAccount: id => data.accounts.find(a => a.id === id),
    getTransactions: () => data.transactions
  };
}
