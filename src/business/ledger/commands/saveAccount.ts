// Command for the `ledger` Domain: add or edit an account. Normalizes the
// id and enforces the uniqueness Rule authoritatively here (AccountForm.tsx
// still runs the same checks against its own `accounts` prop for instant
// inline feedback — see that component's comment — but this is what
// actually decides).
//
// A plain function that can fail, so it returns a discriminated union
// instead of just the next `LedgerData` — the `ok: false` branch carries
// no `data` at all, which is what tells business/store/useLedgerStore.ts
// not to call `set()`.
import type { LedgerData, AccountFormPayload } from '@/business/shared/models';
import { normalizeAccountId } from '../queries/accountPath';
import { isAccountIdTaken } from '../rules/accountIdUniqueRule';

export type SaveAccountResult = { ok: true; data: LedgerData } | { ok: false; error: string };

export function saveAccount(current: LedgerData, payload: AccountFormPayload): SaveAccountResult {
  const { title, id: rawId, oldId, makeDefault } = payload;
  const trimmedTitle = title.trim();
  const id = normalizeAccountId(rawId);

  if (!trimmedTitle) return { ok: false, error: 'Title is required.' };
  if (!id) return { ok: false, error: 'Give the account a path, e.g. expenses.groceries.edeka' };
  if (isAccountIdTaken(current.accounts, id, oldId)) {
    return { ok: false, error: `An account with the path "${id}" already exists.` };
  }

  const nextAccounts = oldId
    ? current.accounts.map(a => (a.id === oldId ? { id, title: trimmedTitle } : a))
    : [...current.accounts, { id, title: trimmedTitle }];

  const nextTransactions =
    oldId && oldId !== id
      ? current.transactions.map(t => ({
          ...t,
          from: t.from === oldId ? id : t.from,
          to: t.to === oldId ? id : t.to
        }))
      : current.transactions;

  let nextDefaultId = current.settings.defaultAccountId;
  if (makeDefault) {
    nextDefaultId = id;
  } else if (oldId && nextDefaultId === oldId) {
    nextDefaultId = null;
  }

  return {
    ok: true,
    data: {
      ...current,
      accounts: nextAccounts,
      transactions: nextTransactions,
      settings: { ...current.settings, defaultAccountId: nextDefaultId }
    }
  };
}
