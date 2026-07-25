import type { Repository } from '@/business/shared/repository';

export function createSetMainCurrency(repo: Repository) {
  return function setMainCurrency(currency: string): void {
    const data = repo.getData();
    repo.setData({ ...data, settings: { ...data.settings, mainCurrency: currency } });
  };
}
