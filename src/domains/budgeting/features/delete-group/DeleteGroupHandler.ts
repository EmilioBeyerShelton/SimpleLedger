import type { CommandOutcome } from '@/domains/shared/cqrs';
import type { LedgerData } from '@/types/ledger';
import type { DeleteGroupCommand } from './DeleteGroupCommand';

export function deleteGroupHandler(data: LedgerData, command: DeleteGroupCommand): CommandOutcome<void> {
  return {
    data: {
      ...data,
      groups: data.groups.filter(g => g.id !== command.id),
      groupTransactions: data.groupTransactions.filter(gt => gt.groupId !== command.id)
    },
    result: undefined
  };
}
