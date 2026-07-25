import type { Repository } from '@/business/shared/repository';

export function createSetBaseAssetAccount(repo: Repository) {
  return function setBaseAssetAccount(id: string | null): void {
    const data = repo.getData();
    repo.setData({ ...data, settings: { ...data.settings, baseAssetAccountId: id } });
  };
}
