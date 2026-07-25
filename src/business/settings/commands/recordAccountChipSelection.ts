import type { LedgerData } from '@/business/shared/models';

// Bumps the tally behind TransactionsPage's asset-account chip row (see
// src/business/ledger/queries/assetAccountChips.ts) so the most-selected
// chips float to the front over time. Called once per chip *selection*,
// never on deselect — declining to use a filter isn't signal about which
// account matters most.
export function recordAccountChipSelection(current: LedgerData, accountId: string): LedgerData {
  const counts = current.settings.accountChipCounts ?? {};
  return {
    ...current,
    settings: {
      ...current.settings,
      accountChipCounts: { ...counts, [accountId]: (counts[accountId] ?? 0) + 1 }
    }
  };
}
