import type { Command } from '@/domains/shared/cqrs';

export const ADD_GROUP = 'budgeting/addGroup' as const;

export interface AddGroupCommand extends Command<void> {
  type: typeof ADD_GROUP;
  name: string;
  members: string[];
  budget: number | null;
}

export function addGroupCommand(name: string, members: string[], budget: number | null): AddGroupCommand {
  return { type: ADD_GROUP, name, members, budget };
}
