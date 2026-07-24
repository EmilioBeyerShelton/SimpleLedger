// Business Domain Rule for `ledger` — two accounts can never share a path.
// Enforced authoritatively in ../features/save-account/SaveAccountHandler.ts
// (AccountForm.tsx still runs the same check itself against the `accounts`
// prop it already has, for instant inline feedback — see that component's
// comment — but the Handler is what actually decides, not the UI check).
import type { Account } from '@/types/ledger';

export function isAccountIdTaken(accounts: Account[], id: string, excludingId: string | null): boolean {
  return accounts.some(a => a.id === id && a.id !== excludingId);
}
