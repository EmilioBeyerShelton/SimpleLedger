// Command for the `ledger` Domain: the write step of CSV import, once the
// user has confirmed the preview table built by
// ../queries/importPreview.ts. Every account id on every row is expected
// to already exist in `data.accounts` by the time this runs — mapped
// accounts were matched against the existing list, classified accounts
// come from suggestToAccount (which only ever returns an id it's already
// seen on a real transaction), and the fallback account is guaranteed to
// exist by ensureImportFallbackAccount (see lib/db/mapping.ts) before the
// page ever loads. So unlike addTransaction.ts, this Command doesn't need
// to validate or create accounts — ImportTransactionsPage's preview step
// is where a bad row gets caught, not here.
import type { Repository } from '@/business/shared/repository';
import type { Transaction } from '@/business/shared/models';
import { nextId } from '@/business/shared/nextId';

export interface ImportTransactionInput {
  title: string;
  /** Unsigned magnitude, > 0. */
  amount: number;
  /** ISO date string, YYYY-MM-DD. */
  date: string;
  from: string;
  to: string;
  /** True when queries/duplicateDetection.ts flagged this row as a likely
   * re-import of existing ledger content — still imported (per the
   * product decision for this feature), just tagged `status: 'flagged'`
   * so it's findable afterward. */
  flagged: boolean;
}

export function createImportTransactions(repo: Repository) {
  return function importTransactions(rows: ImportTransactionInput[]): { imported: number } {
    if (!rows.length) return { imported: 0 };

    const data = repo.getData();
    let id = nextId(data.transactions);
    const newTransactions: Transaction[] = rows.map(r => ({
      id: id++,
      date: r.date,
      title: r.title,
      amount: r.amount,
      from: r.from,
      to: r.to,
      tags: ['imported'],
      status: r.flagged ? 'flagged' : undefined
    }));

    repo.setData({ ...data, transactions: [...data.transactions, ...newTransactions] });
    return { imported: newTransactions.length };
  };
}
