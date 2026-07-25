import type { Repository } from '@/business/shared/repository';
import { nextId } from '@/business/shared/nextId';

export interface AddGroupParams {
  name: string;
  members: string[];
  budget: number | null;
}

export function createAddGroup(repo: Repository) {
  return function addGroup({ name, members, budget }: AddGroupParams): void {
    const data = repo.getData();
    repo.setData({
      ...data,
      groups: [...data.groups, { id: nextId(data.groups), name, members, budget }]
    });
  };
}
