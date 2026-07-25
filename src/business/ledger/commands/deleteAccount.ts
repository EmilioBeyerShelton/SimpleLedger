import type { LedgerData } from '@/business/shared/models';
import { isAccountInUse } from '../rules/accountInUseRule';

export type DeleteAccountResult = { ok: true; data: LedgerData } | { ok: false; reason: string };

export function deleteAccount(current: LedgerData, id: string): DeleteAccountResult {
  if (isAccountInUse(current.transactions, id)) {
    return {
      ok: false,
      reason: 'This account is used by one or more expenses — reassign or delete those first.'
    };
  }

  return {
    ok: true,
    data: {
      ...current,
      accounts: current.accounts.filter(a => a.id !== id),
      settings: {
        ...current.settings,
        defaultAccountId:
          current.settings.defaultAccountId === id ? null : current.settings.defaultAccountId
      }
    }
  };
}
