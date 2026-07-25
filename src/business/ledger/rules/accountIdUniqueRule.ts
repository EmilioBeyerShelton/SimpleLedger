// Business Domain Rule for `ledger` — two accounts can never share a path.
// Enforced authoritatively in ../commands/saveAccount.ts (AccountForm.tsx
// still runs the same check itself against the `accounts` prop it already
// has, for instant inline feedback — see that component's comment — but
// the Command is what actually decides, not the UI check).
import type { Account } from '@/business/shared/models';

export function isAccountIdTaken(
  accounts: Account[],
  id: string,
  excludingId: string | null
): boolean {
  return accounts.some(a => a.id === id && a.id !== excludingId);
}
