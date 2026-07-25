import type { Repository } from '@/business/shared/repository';

export function createSetDefaultAccount(repo: Repository) {
  return function setDefaultAccount(id: string | null): void {
    const data = repo.getData();
    repo.setData({ ...data, settings: { ...data.settings, defaultAccountId: id } });
  };
}
