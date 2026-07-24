import type { Command } from '@/domains/shared/cqrs';

export const DELETE_ACCOUNT = 'ledger/deleteAccount' as const;

export interface DeleteAccountResult {
  ok: boolean;
  reason?: string;
}

export interface DeleteAccountCommand extends Command<DeleteAccountResult> {
  type: typeof DELETE_ACCOUNT;
  id: string;
}

export function deleteAccountCommand(id: string): DeleteAccountCommand {
  return { type: DELETE_ACCOUNT, id };
}
