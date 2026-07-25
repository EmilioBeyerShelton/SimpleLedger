import type { Repository } from '@/business/shared/repository';

export function createDeleteGroup(repo: Repository) {
  return function deleteGroup(id: number): void {
    const data = repo.getData();
    repo.setData({
      ...data,
      groups: data.groups.filter(g => g.id !== id),
      groupTransactions: data.groupTransactions.filter(gt => gt.groupId !== id)
    });
  };
}
