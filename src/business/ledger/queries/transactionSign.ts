// Pure query — no repository dependency. Presentation already holds the
// transaction and `data.settings.baseAssetAccountId`, so this is a plain
// function rather than a factory.
import type { Transaction } from '@/business/shared/models';

// An account is "under" a base asset account if it IS that account, or any
// node on its dotted path passes through it — i.e. the base account id is
// itself, or a dot-separated prefix of, the account id.
function isUnderBaseAccount(accountId: string, baseAssetAccountId: string): boolean {
  return accountId === baseAssetAccountId || accountId.startsWith(baseAssetAccountId + '.');
}

export interface GetSignedAmountParams {
  transaction: Pick<Transaction, 'from' | 'amount'>;
  baseAssetAccountId: string | null | undefined;
}

// A transaction's `amount` is stored as an unsigned magnitude; this derives
// the sign it should be *displayed* with. Money leaving the base asset
// account (or any account on its path) is a spend, shown negative;
// everything else — including income into the base account — is shown
// positive. No base asset account configured means every amount stays
// positive, matching this app's pre-existing unsigned display.
export function getSignedAmount({
  transaction,
  baseAssetAccountId
}: GetSignedAmountParams): number {
  if (!baseAssetAccountId) return transaction.amount;
  return isUnderBaseAccount(transaction.from, baseAssetAccountId)
    ? -transaction.amount
    : transaction.amount;
}
