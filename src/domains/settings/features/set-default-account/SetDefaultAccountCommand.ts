import type { Command } from '@/domains/shared/cqrs';

export const SET_DEFAULT_ACCOUNT = 'settings/setDefaultAccount' as const;

export interface SetDefaultAccountCommand extends Command<void> {
  type: typeof SET_DEFAULT_ACCOUNT;
  id: string | null;
}

export function setDefaultAccountCommand(id: string | null): SetDefaultAccountCommand {
  return { type: SET_DEFAULT_ACCOUNT, id };
}
