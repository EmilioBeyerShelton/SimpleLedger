// Resets to defaults, but a reset shouldn't resurface the first-visit
// welcome prompt for a user who's already seen it.
import type { Repository } from '@/domains/shared/repository';
import { defaultData } from '@/lib/persistence/normalize';

export function createClearData(repo: Repository) {
  return function clearData(): void {
    const data = repo.getData();
    const next = defaultData();
    repo.setData({
      ...next,
      settings: { ...next.settings, hasSeenWelcome: data.settings.hasSeenWelcome ?? false }
    });
  };
}
