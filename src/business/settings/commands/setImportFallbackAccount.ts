// Mirrors setBaseAssetAccount.ts exactly. The account itself is expected
// to already exist by the time this runs — SettingsPage uses an
// AccountPicker (existing accounts only, plus a saveAccount-backed "add
// new" flow, same as TransactionForm.tsx), not a free-text path picker,
// since transactions.to/from actually get written against this id.
import type { Repository } from '@/business/shared/repository';

export function createSetImportFallbackAccount(repo: Repository) {
  return function setImportFallbackAccount(id: string): void {
    const data = repo.getData();
    repo.setData({ ...data, settings: { ...data.settings, importFallbackAccountId: id } });
  };
}
