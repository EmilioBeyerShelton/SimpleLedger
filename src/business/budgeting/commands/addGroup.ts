import type { LedgerData } from '@/business/shared/models';
import { nextId } from '@/business/shared/nextId';

export interface AddGroupParams {
  name: string;
  members: string[];
  budget: number | null;
}

export function addGroup(
  current: LedgerData,
  { name, members, budget }: AddGroupParams
): LedgerData {
  return {
    ...current,
    groups: [...current.groups, { id: nextId(current.groups), name, members, budget }]
  };
}
