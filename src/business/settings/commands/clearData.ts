// Resets to defaults, but a reset shouldn't resurface the first-visit
// welcome prompt for a user who's already seen it.
import type { Repository } from '@/business/shared/repository';
import { defaultData as defaultPersistedData } from '@/data';
import { toBusinessLedgerData } from '@/business/shared/mappers';

export function createClearData(repo: Repository) {
  return function clearData(): void {
    const data = repo.getData();
    const next = toBusinessLedgerData(defaultPersistedData());
    repo.setData({
      ...next,
      settings: { ...next.settings, hasSeenWelcome: data.settings.hasSeenWelcome ?? false }
    });
  };
}
