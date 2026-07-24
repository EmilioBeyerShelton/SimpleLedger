import type { Command } from '@/domains/shared/cqrs';

export const DELETE_GROUP = 'budgeting/deleteGroup' as const;

export interface DeleteGroupCommand extends Command<void> {
  type: typeof DELETE_GROUP;
  id: number;
}

export function deleteGroupCommand(id: number): DeleteGroupCommand {
  return { type: DELETE_GROUP, id };
}
