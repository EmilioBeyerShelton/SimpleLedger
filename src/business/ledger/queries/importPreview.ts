// Pure query for the `ledger` Domain — turns mapped CSV rows into the rows
// ImportTransactionsPage's preview table shows, deciding each row's
// from/to accounts and duplicate flag. No repository dependency:
// Presentation already has everything this needs (parsed CSV rows,
// accounts, transaction history, settings) as data in hand. The actual
// write (once the user confirms the preview) is a separate Command — see
// ../commands/importTransactions.ts.
import type { Account, Transaction } from '@/business/shared/models';
import { suggestToAccount } from './classifyAccount';
import { isLikelyDuplicate } from './duplicateDetection';
import { parseAmount, parseDate } from '@/infrastructure/utils/importParsing';

// Column indexes into each row of the parsed CSV (see lib/utils/csv.ts).
// `toAccount` is optional — most bank exports don't have one, in which
// case every row falls through to the title classifier / fallback account
// instead (see buildImportPreview's own comment below).
export interface ImportColumnMapping {
  title: number;
  amount: number;
  date: number;
  toAccount: number | null;
}

export type ToAccountSource = 'mapped' | 'classified' | 'fallback';

export interface ImportPreviewRow {
  rowIndex: number;
  title: string;
  /** Unsigned magnitude, or null if the mapped amount cell couldn't be
   * parsed as a number at all. */
  amount: number | null;
  /** ISO YYYY-MM-DD, or null if the mapped date cell couldn't be parsed. */
  date: string | null;
  from: string;
  to: string;
  /** Where `to` (or `from`, for an income row — see the direction comment
   * below) actually came from — the preview table uses this to explain
   * *why* a row landed on a given account. */
  toAccountSource: ToAccountSource;
  /** Same amount, date within +-1 day, on an existing transaction that
   * already touches the account this import is running against — see
   * duplicateDetection.ts. Still importable; just surfaced for review. */
  flagged: boolean;
  /** False when the row is missing something a Transaction can't do
   * without (title, a parseable positive amount, a parseable date, or
   * distinct from/to accounts) — ImportTransactionsPage defaults these
   * rows to unchecked and blocks editing them in without fixing the
   * underlying cell mapping. */
  valid: boolean;
}

export interface BuildImportPreviewParams {
  /** Data rows only, one array of cell strings per row — see
   * lib/utils/csv.ts's ParsedCsv.rows. */
  rows: string[][];
  mapping: ImportColumnMapping;
  /** The account this statement/file is for, chosen once before upload —
   * every row's "other" leg is `to` or `from` depending on the sign of
   * its amount (see the direction comment below). */
  selectedAccountId: string;
  accounts: Account[];
  /** Existing transaction history — feeds both the title classifier
   * (suggestToAccount) and duplicate detection. */
  transactions: Transaction[];
  importFallbackAccountId: string;
}

function findAccountByIdOrTitle(accounts: Account[], text: string): Account | undefined {
  const norm = text.trim().toLowerCase();
  if (!norm) return undefined;
  return accounts.find(a => a.id.toLowerCase() === norm || a.title.toLowerCase() === norm);
}

export function buildImportPreview({
  rows,
  mapping,
  selectedAccountId,
  accounts,
  transactions,
  importFallbackAccountId
}: BuildImportPreviewParams): ImportPreviewRow[] {
  return rows.map((cols, rowIndex) => {
    const title = (cols[mapping.title] ?? '').trim();
    const signedAmount = parseAmount(cols[mapping.amount]);
    const date = parseDate(cols[mapping.date]);
    const amount = signedAmount == null ? null : Math.abs(signedAmount);

    const mappedText = mapping.toAccount != null ? (cols[mapping.toAccount] ?? '').trim() : '';
    const mappedAccount = mappedText ? findAccountByIdOrTitle(accounts, mappedText) : undefined;

    let derivedAccountId: string;
    let toAccountSource: ToAccountSource;
    if (mappedAccount) {
      derivedAccountId = mappedAccount.id;
      toAccountSource = 'mapped';
    } else {
      const suggestion = title ? suggestToAccount({ transactions, title }) : null;
      if (suggestion) {
        derivedAccountId = suggestion.accountId;
        toAccountSource = 'classified';
      } else {
        derivedAccountId = importFallbackAccountId;
        toAccountSource = 'fallback';
      }
    }

    // Direction: a negative amount is money leaving the selected account
    // (an expense) — `from` = selected, `to` = the derived/mapped
    // account. A positive amount is money arriving (income) and the
    // roles swap — `to` = selected, `from` = derived. This is the
    // explicit product decision for this feature: the mapped/classified
    // account isn't always literally "the to account" despite the
    // column/classifier both being named that; it's "the other account",
    // placed on whichever side the amount's sign says it belongs.
    const isExpense = signedAmount != null && signedAmount < 0;
    const from = isExpense ? selectedAccountId : derivedAccountId;
    const to = isExpense ? derivedAccountId : selectedAccountId;

    const flagged =
      amount != null && amount > 0 && date != null
        ? isLikelyDuplicate({ transactions, accountId: selectedAccountId, amount, date })
        : false;

    return {
      rowIndex,
      title,
      amount,
      date,
      from,
      to,
      toAccountSource,
      flagged,
      valid: !!title && amount != null && amount > 0 && !!date && from !== to
    };
  });
}
