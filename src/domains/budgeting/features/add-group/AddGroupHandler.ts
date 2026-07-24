import type { CommandOutcome } from '@/domains/shared/cqrs';
import type { LedgerData } from '@/types/ledger';
import { nextId } from '@/domains/shared/nextId';
import type { AddGroupCommand } from './AddGroupCommand';

export function addGroupHandler(data: LedgerData, command: AddGroupCommand): CommandOutcome<void> {
  return {
    data: {
      ...data,
      groups: [...data.groups, { id: nextId(data.groups), name: command.name, members: command.members, budget: command.budget }]
    },
    result: undefined
  };
}
