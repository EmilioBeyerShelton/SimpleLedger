import type { LedgerData } from '@/business/shared/models';

export function deleteGroup(current: LedgerData, id: number): LedgerData {
  return {
    ...current,
    groups: current.groups.filter(g => g.id !== id),
    groupTransactions: current.groupTransactions.filter(gt => gt.groupId !== id)
  };
}
