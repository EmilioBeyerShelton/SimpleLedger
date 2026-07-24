// QueryHandler for the `ledger` Domain's "suggest a to-account from the
// title" Feature. Rebuilds the title/account frequency model from
// `data.transactions` on every call rather than caching it — see
// classifyAccount.ts's buildTitleAccountModel comment for why that's an
// acceptable, documented tradeoff at this app's data scale. If the
// dataset ever grows large enough for this to matter, this Handler (not
// the Presentation layer) is the place to add caching, e.g. keyed off a
// reference to `data.transactions`.
import type { LedgerData } from '@/types/ledger';
import { buildTitleAccountModel, suggestToAccount, rankToAccounts, type AccountSuggestion } from '../../services/classifyAccount';
import type { SuggestToAccountQuery, RankToAccountsQuery } from './SuggestToAccountQuery';

export function suggestToAccountHandler(data: LedgerData, query: SuggestToAccountQuery): AccountSuggestion | null {
  const model = buildTitleAccountModel(data.transactions);
  return suggestToAccount(model, query.title);
}

export function rankToAccountsHandler(data: LedgerData, query: RankToAccountsQuery): AccountSuggestion[] {
  const model = buildTitleAccountModel(data.transactions);
  return rankToAccounts(model, query.title);
}
