import type { Repository } from '@/business/shared/repository';

// Bumps the tally behind TransactionsPage's asset-account chip row (see
// src/business/ledger/queries/assetAccountChips.ts) so the most-selected
// chips float to the front over time. Called once per chip *selection*,
// never on deselect — declining to use a filter isn't signal about which
// account matters most.
export function createRecordAccountChipSelection(repo: Repository) {
  return function recordAccountChipSelection(accountId: string): void {
    const data = repo.getData();
    const counts = data.settings.accountChipCounts ?? {};
    repo.setData({
      ...data,
      settings: {
        ...data.settings,
        accountChipCounts: { ...counts, [accountId]: (counts[accountId] ?? 0) + 1 }
      }
    });
  };
}
