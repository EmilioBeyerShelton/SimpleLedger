import type { CommandOutcome } from '@/domains/shared/cqrs';
import type { LedgerData } from '@/types/ledger';
import { isAccountInUse } from '../../rules/accountInUseRule';
import type { DeleteAccountCommand, DeleteAccountResult } from './DeleteAccountCommand';

export function deleteAccountHandler(data: LedgerData, command: DeleteAccountCommand): CommandOutcome<DeleteAccountResult> {
  const { id } = command;
  if (isAccountInUse(data.transactions, id)) {
    return {
      data,
      result: { ok: false, reason: 'This account is used by one or more expenses — reassign or delete those first.' }
    };
  }

  return {
    data: {
      ...data,
      accounts: data.accounts.filter(a => a.id !== id),
      settings: { ...data.settings, defaultAccountId: data.settings.defaultAccountId === id ? null : data.settings.defaultAccountId }
    },
    result: { ok: true }
  };
}
