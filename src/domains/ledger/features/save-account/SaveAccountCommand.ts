import type { Command } from '@/domains/shared/cqrs';
import type { AccountFormPayload } from '@/types/ledger';

export const SAVE_ACCOUNT = 'ledger/saveAccount' as const;

export interface SaveAccountResult {
  ok: boolean;
  error?: string;
}

export interface SaveAccountCommand extends Command<SaveAccountResult> {
  type: typeof SAVE_ACCOUNT;
  payload: AccountFormPayload;
}

export function saveAccountCommand(payload: AccountFormPayload): SaveAccountCommand {
  return { type: SAVE_ACCOUNT, payload };
}
