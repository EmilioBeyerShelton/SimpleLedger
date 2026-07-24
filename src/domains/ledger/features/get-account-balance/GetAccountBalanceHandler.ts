import type { LedgerData } from '@/types/ledger';
import { accountBalance } from '../../services/balanceService';
import type { GetAccountBalanceQuery } from './GetAccountBalanceQuery';

export function getAccountBalanceHandler(data: LedgerData, query: GetAccountBalanceQuery): number {
  return accountBalance(query.accountId, data.transactions);
}
