// Public surface of the `ledger` Domain. Every Command below is a plain
// function — `(current: LedgerData, params) => LedgerData` (or a Result
// type for the two that can fail) — with no injected dependency at all.
// business/store/useLedgerStore.ts is the only caller: it reads its own
// `data`, calls the Command, and `set()`s whatever comes back. Everything
// under rules/ stays internal to the Domain.
export { DEFAULT_IMPORT_FALLBACK_ACCOUNT_ID } from '@/data';
export { addTransaction } from './commands/addTransaction';
export { updateTransaction } from './commands/updateTransaction';
export type { UpdateTransactionParams } from './commands/updateTransaction';
export { deleteTransaction } from './commands/deleteTransaction';
export { saveAccount } from './commands/saveAccount';
export type { SaveAccountResult } from './commands/saveAccount';
export { deleteAccount } from './commands/deleteAccount';
export type { DeleteAccountResult } from './commands/deleteAccount';
export { importTransactions } from './commands/importTransactions';
export type {
  ImportTransactionInput,
  ImportTransactionsResult
} from './commands/importTransactions';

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
