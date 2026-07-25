// Pure query — no repository dependency, same shape as transactionSign.ts's
// "is this account under the base asset account" check (duplicated here
// rather than imported, since that helper is private to its own file and
// this is the only other place the rule is needed). Presentation already
// holds `data.accounts` and `data.settings`, so this is a plain function.
import type { Account } from '@/business/shared/models';

function isUnderBaseAccount(accountId: string, baseAssetAccountId: string): boolean {
  return accountId === baseAssetAccountId || accountId.startsWith(baseAssetAccountId + '.');
}

export interface GetAssetAccountChipsParams {
  accounts: Account[];
  baseAssetAccountId: string | null | undefined;
  /** accountId -> selection count, from `settings.accountChipCounts` — see
   * src/business/settings/commands/recordAccountChipSelection.ts. */
  chipCounts: Record<string, number> | null | undefined;
  /** `settings.defaultAccountId` — the account TransactionForm pre-fills as
   * "from" (see TransactionForm.tsx's `preferredFromId`). Pinned first in
   * the chip row regardless of its selection count, since it's already the
   * account a person is most likely reaching for; added even if it falls
   * outside the base asset subtree so it's never silently missing. */
  defaultAccountId?: string | null;
}

// The quick-filter chip row on the Transactions tab: every account on the
// base asset account's own path (itself plus every descendant — "your own
// money" per Settings.baseAssetAccountId's doc comment), ordered
// most-selected first so the chips a person actually taps float to the
// front over time. Ties (including "never selected", count 0) fall back to
// alphabetical by title for a stable, predictable order. No base asset
// account configured means there's no subtree to show chips for.
export function getAssetAccountChips({
  accounts,
  baseAssetAccountId,
  chipCounts,
  defaultAccountId
}: GetAssetAccountChipsParams): Account[] {
  if (!baseAssetAccountId) return [];
  const counts = chipCounts ?? {};
  const rest = accounts
    .filter(a => a.id !== defaultAccountId && isUnderBaseAccount(a.id, baseAssetAccountId))
    .sort((a, b) => {
      const byCount = (counts[b.id] ?? 0) - (counts[a.id] ?? 0);
      return byCount !== 0 ? byCount : a.title.localeCompare(b.title);
    });

  const defaultAccount = defaultAccountId
    ? accounts.find(a => a.id === defaultAccountId)
    : undefined;
  return defaultAccount ? [defaultAccount, ...rest] : rest;
}
