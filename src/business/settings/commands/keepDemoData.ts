import type { Repository } from '@/business/shared/repository';

export function createKeepDemoData(repo: Repository) {
  return function keepDemoData(): void {
    const data = repo.getData();
    repo.setData({ ...data, settings: { ...data.settings, isDemoData: false } });
  };
}
