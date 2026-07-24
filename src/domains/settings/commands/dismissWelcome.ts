import type { Repository } from '@/domains/shared/repository';

export function createDismissWelcome(repo: Repository) {
  return function dismissWelcome(): void {
    const data = repo.getData();
    repo.setData({ ...data, settings: { ...data.settings, hasSeenWelcome: true } });
  };
}
