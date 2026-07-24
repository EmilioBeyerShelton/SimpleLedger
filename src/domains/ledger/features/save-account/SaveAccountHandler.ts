// CommandHandler for the `ledger` Domain's "add or edit an account"
// Feature. Normalizes the account id and enforces the uniqueness Rule
// authoritatively here (AccountForm.tsx still runs the same checks against
// its `accounts` prop for instant inline feedback — see that component's
// comment — but this Handler is what actually decides). Logic otherwise
// moved verbatim from useLedgerStore's old `saveAccount` method.
import type { CommandOutcome } from '@/domains/shared/cqrs';
import type { LedgerData } from '@/types/ledger';
import { normalizeAccountId } from '../../services/accountPath';
import { isAccountIdTaken } from '../../rules/accountIdUniqueRule';
import type { SaveAccountCommand, SaveAccountResult } from './SaveAccountCommand';

export function saveAccountHandler(data: LedgerData, command: SaveAccountCommand): CommandOutcome<SaveAccountResult> {
  const { title, id: rawId, oldId, makeDefault } = command.payload;
  const trimmedTitle = title.trim();
  const id = normalizeAccountId(rawId);

  if (!trimmedTitle) return { data, result: { ok: false, error: 'Title is required.' } };
  if (!id) return { data, result: { ok: false, error: 'Give the account a path, e.g. expenses.groceries.edeka' } };
  if (isAccountIdTaken(data.accounts, id, oldId)) {
    return { data, result: { ok: false, error: `An account with the path "${id}" already exists.` } };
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

  return {
    data: {
      ...data,
      accounts: nextAccounts,
      transactions: nextTransactions,
      settings: { ...data.settings, defaultAccountId: nextDefaultId }
    },
    result: { ok: true }
  };
}
