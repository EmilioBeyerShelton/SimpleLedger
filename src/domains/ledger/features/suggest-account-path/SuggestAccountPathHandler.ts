import type { LedgerData } from '@/types/ledger';
import { suggestAccountPaths } from '../../services/accountPath';
import type { SuggestAccountPathQuery } from './SuggestAccountPathQuery';

export function suggestAccountPathHandler(data: LedgerData, query: SuggestAccountPathQuery): string[] {
  return suggestAccountPaths(data.accounts, query.input);
}
