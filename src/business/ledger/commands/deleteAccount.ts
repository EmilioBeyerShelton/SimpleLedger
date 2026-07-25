import type { Repository } from '@/business/shared/repository';
import { isAccountInUse } from '../rules/accountInUseRule';

export interface DeleteAccountResult {
  ok: boolean;
  reason?: string;
}

export function createDeleteAccount(repo: Repository) {
  return function deleteAccount(id: string): DeleteAccountResult {
    const data = repo.getData();
    if (isAccountInUse(data.transactions, id)) {
      return {
        ok: false,
        reason: 'This account is used by one or more expenses — reassign or delete those first.'
      };
    }

    repo.setData({
      ...data,
      accounts: data.accounts.filter(a => a.id !== id),
      settings: {
        ...data.settings,
        defaultAccountId:
          data.settings.defaultAccountId === id ? null : data.settings.defaultAccountId
      }
    });
    return { ok: true };
  };
}
