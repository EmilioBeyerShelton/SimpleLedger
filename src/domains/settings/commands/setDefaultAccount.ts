import type { Repository } from '@/domains/shared/repository';

export function createSetDefaultAccount(repo: Repository) {
  return function setDefaultAccount(id: string | null): void {
    const data = repo.getData();
    repo.setData({ ...data, settings: { ...data.settings, defaultAccountId: id } });
  };
}
