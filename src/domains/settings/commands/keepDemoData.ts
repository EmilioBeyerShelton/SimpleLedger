import type { Repository } from '@/domains/shared/repository';

export function createKeepDemoData(repo: Repository) {
  return function keepDemoData(): void {
    const data = repo.getData();
    repo.setData({ ...data, settings: { ...data.settings, isDemoData: false } });
  };
}
