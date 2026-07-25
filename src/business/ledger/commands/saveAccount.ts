// Command for the `ledger` Domain: add or edit an account. Normalizes the
// id and enforces the uniqueness Rule authoritatively here (AccountForm.tsx
// still runs the same checks against its own `accounts` prop for instant
// inline feedback — see that component's comment — but this is what
// actually decides).
import type { Repository } from '@/business/shared/repository';
import type { AccountFormPayload } from '@/business/shared/models';
import { normalizeAccountId } from '../queries/accountPath';
import { isAccountIdTaken } from '../rules/accountIdUniqueRule';

export interface SaveAccountResult {
  ok: boolean;
  error?: string;
}

export function createSaveAccount(repo: Repository) {
  return function saveAccount(payload: AccountFormPayload): SaveAccountResult {
    const data = repo.getData();
    const { title, id: rawId, oldId, makeDefault } = payload;
    const trimmedTitle = title.trim();
    const id = normalizeAccountId(rawId);

    if (!trimmedTitle) return { ok: false, error: 'Title is required.' };
    if (!id) return { ok: false, error: 'Give the account a path, e.g. expenses.groceries.edeka' };
    if (isAccountIdTaken(data.accounts, id, oldId)) {
      return { ok: false, error: `An account with the path "${id}" already exists.` };
    }

    const nextAccounts = oldId
      ? data.accounts.map(a => (a.id === oldId ? { id, title: trimmedTitle } : a))
      : [...data.accounts, { id, title: trimmedTitle }];

    const nextTransactions =
      oldId && oldId !== id
        ? data.transactions.map(t => ({
            ...t,
            from: t.from === oldId ? id : t.from,
            to: t.to === oldId ? id : t.to
          }))
        : data.transactions;

    let nextDefaultId = data.settings.defaultAccountId;
    if (makeDefault) {
      nextDefaultId = id;
    } else if (oldId && nextDefaultId === oldId) {
      nextDefaultId = null;
    }

    repo.setData({
      ...data,
      accounts: nextAccounts,
      transactions: nextTransactions,
      settings: { ...data.settings, defaultAccountId: nextDefaultId }
    });
    return { ok: true };
  };
}
