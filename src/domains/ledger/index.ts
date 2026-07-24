// Public surface of the `ledger` Domain — the only things Presentation (or
// src/domains/index.ts's registry) should import from `@/domains/ledger`.
// Everything under services/, rules/, repository.ts stays internal to the
// Domain; features/*/Handler.ts files are internal too — Presentation only
// ever sees a Command/Query factory plus `dispatch()`/`query()`.
import type { CommandHandlerRegistry, QueryHandlerRegistry } from '@/domains/shared/cqrs';

import { ADD_TRANSACTION } from './features/add-transaction/AddTransactionCommand';
import { addTransactionHandler } from './features/add-transaction/AddTransactionHandler';
import { UPDATE_TRANSACTION } from './features/update-transaction/UpdateTransactionCommand';
import { updateTransactionHandler } from './features/update-transaction/UpdateTransactionHandler';
import { DELETE_TRANSACTION } from './features/delete-transaction/DeleteTransactionCommand';
import { deleteTransactionHandler } from './features/delete-transaction/DeleteTransactionHandler';
import { SAVE_ACCOUNT } from './features/save-account/SaveAccountCommand';
import { saveAccountHandler } from './features/save-account/SaveAccountHandler';
import { DELETE_ACCOUNT } from './features/delete-account/DeleteAccountCommand';
import { deleteAccountHandler } from './features/delete-account/DeleteAccountHandler';

import { GET_ACCOUNT_BALANCE } from './features/get-account-balance/GetAccountBalanceQuery';
import { getAccountBalanceHandler } from './features/get-account-balance/GetAccountBalanceHandler';
import { SUGGEST_TO_ACCOUNT, RANK_TO_ACCOUNTS } from './features/suggest-to-account/SuggestToAccountQuery';
import { suggestToAccountHandler, rankToAccountsHandler } from './features/suggest-to-account/SuggestToAccountHandler';
import { SUGGEST_ACCOUNT_PATH } from './features/suggest-account-path/SuggestAccountPathQuery';
import { suggestAccountPathHandler } from './features/suggest-account-path/SuggestAccountPathHandler';

export const commandHandlers: CommandHandlerRegistry = {
  [ADD_TRANSACTION]: addTransactionHandler,
  [UPDATE_TRANSACTION]: updateTransactionHandler,
  [DELETE_TRANSACTION]: deleteTransactionHandler,
  [SAVE_ACCOUNT]: saveAccountHandler,
  [DELETE_ACCOUNT]: deleteAccountHandler
};

export const queryHandlers: QueryHandlerRegistry = {
  [GET_ACCOUNT_BALANCE]: getAccountBalanceHandler,
  [SUGGEST_TO_ACCOUNT]: suggestToAccountHandler,
  [RANK_TO_ACCOUNTS]: rankToAccountsHandler,
  [SUGGEST_ACCOUNT_PATH]: suggestAccountPathHandler
};

export { addTransactionCommand } from './features/add-transaction/AddTransactionCommand';
export { updateTransactionCommand } from './features/update-transaction/UpdateTransactionCommand';
export { deleteTransactionCommand } from './features/delete-transaction/DeleteTransactionCommand';
export { saveAccountCommand } from './features/save-account/SaveAccountCommand';
export type { SaveAccountResult } from './features/save-account/SaveAccountCommand';
export { deleteAccountCommand } from './features/delete-account/DeleteAccountCommand';
export type { DeleteAccountResult } from './features/delete-account/DeleteAccountCommand';
export { getAccountBalanceQuery } from './features/get-account-balance/GetAccountBalanceQuery';
export { suggestToAccountQuery, rankToAccountsQuery } from './features/suggest-to-account/SuggestToAccountQuery';
export { suggestAccountPathQuery } from './features/suggest-account-path/SuggestAccountPathQuery';
export type { AccountSuggestion } from './services/classifyAccount';
export { normalizeAccountId } from './services/accountPath';
