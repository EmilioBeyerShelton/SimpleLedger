// Public surface of the `ledger` Domain. `createLedgerCommands(repo)` is
// the one factory Presentation-adjacent code (useLedgerStore) calls, once,
// injecting the Repository — see ../shared/repository.ts and each
// commands/*.ts file for why mutations need that dependency and queries
// don't. Everything under rules/ stays internal to the Domain.
import type { Repository } from '@/business/shared/repository';
export { DEFAULT_IMPORT_FALLBACK_ACCOUNT_ID } from '@/data';
import { createAddTransaction } from './commands/addTransaction';
import { createUpdateTransaction } from './commands/updateTransaction';
import { createDeleteTransaction } from './commands/deleteTransaction';
import { createSaveAccount } from './commands/saveAccount';
import { createDeleteAccount } from './commands/deleteAccount';
import { createImportTransactions } from './commands/importTransactions';

export function createLedgerCommands(repo: Repository) {
  return {
    addTransaction: createAddTransaction(repo),
    updateTransaction: createUpdateTransaction(repo),
    deleteTransaction: createDeleteTransaction(repo),
    saveAccount: createSaveAccount(repo),
    deleteAccount: createDeleteAccount(repo),
    importTransactions: createImportTransactions(repo)
  };
}

export type { UpdateTransactionParams } from './commands/updateTransaction';
export type { SaveAccountResult } from './commands/saveAccount';
export type { DeleteAccountResult } from './commands/deleteAccount';
export type { ImportTransactionInput } from './commands/importTransactions';

// Pure queries — no Repository needed, called directly by Presentation
// with data it already has (see each file's own comment).
export { getAccountBalance } from './queries/accountBalance';
export type { GetAccountBalanceParams } from './queries/accountBalance';
export { normalizeAccountId, suggestAccountPaths } from './queries/accountPath';
export type { SuggestAccountPathsParams, AccountPathSuggestion } from './queries/accountPath';
export { suggestToAccount, rankToAccounts } from './queries/classifyAccount';
export type {
  AccountSuggestion,
  SuggestToAccountParams,
  RankToAccountsParams
} from './queries/classifyAccount';
export { getSignedAmount } from './queries/transactionSign';
export type { GetSignedAmountParams } from './queries/transactionSign';
export { getAssetAccountChips } from './queries/assetAccountChips';
export type { GetAssetAccountChipsParams } from './queries/assetAccountChips';
export { isLikelyDuplicate } from './queries/duplicateDetection';
export type { IsLikelyDuplicateParams } from './queries/duplicateDetection';
export { buildImportPreview } from './queries/importPreview';
export type {
  ImportColumnMapping,
  ImportPreviewRow,
  ToAccountSource,
  BuildImportPreviewParams
} from './queries/importPreview';

export type { Account, Transaction, TransactionFormPayload, AccountFormPayload } from './models';
