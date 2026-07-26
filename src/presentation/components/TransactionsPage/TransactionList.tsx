// The date-grouped transaction list + its two empty states — split out of
// TransactionsPage.tsx, which still owns search/sort/filter state and hands
// this component the already-filtered, already-grouped result plus a tap
// handler; this component itself has no state of its own.
import { accountName, formatAmount, groupName } from '@/infrastructure/utils/format';
import { getSignedAmount } from '@/business/ledger';
import { cn } from '@/infrastructure/utils/cn';
import { Badge } from '@/presentation/components/ui/badge';
import type {
  Account,
  Group,
  GroupTransaction,
  Settings,
  Transaction
} from '@/business/shared/models';

// One group per calendar day — rendered as its own bordered card with the
// day's label ("Today" / "Yesterday" / a formatted date) above it.
export interface TxGroup {
  date: string;
  label: string;
  transactions: Transaction[];
}

interface TransactionListProps {
  /** Whether `data.transactions` is non-empty overall — distinct from
   * `groups` being empty, which can also mean "filtered down to nothing".
   * Drives which of the two empty-state messages (if any) is shown. */
  hasAnyTransactions: boolean;
  groups: TxGroup[];
  accounts: Account[];
  /** Budget groups (`data.groups`) — named to avoid colliding with `groups`
   * (the day-grouped transactions) above. */
  budgetGroups: Group[];
  settings: Settings;
  linkByTxId: Map<number, GroupTransaction>;
  onSelect: (id: number) => void;
}

export function TransactionList({
  hasAnyTransactions,
  groups,
  accounts,
  budgetGroups,
  settings,
  linkByTxId,
  onSelect
}: TransactionListProps) {
  const hasBaseAccount = !!settings.baseAssetAccountId;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
      {!hasAnyTransactions && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No expenses yet. Tap "Add expense" to create your first one.
        </p>
      )}
      {hasAnyTransactions && groups.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No expenses match your search or filters.
        </p>
      )}

      <div className="flex flex-col gap-4">
        {groups.map(group => (
          <div key={group.date}>
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {group.label}
            </div>
            {/* `overflow-hidden` clips each row's own corners to this
                container's `rounded-lg`; rows use `border-b last:border-b-0`
                for the thin separators between them, same trick as the
                card's outer border replacing the old flat `border-b` list. */}
            <div className="overflow-hidden rounded-lg border">
              {group.transactions.map(t => {
                const link = linkByTxId.get(t.id);
                const signed = getSignedAmount({
                  transaction: t,
                  baseAssetAccountId: settings.baseAssetAccountId
                });
                return (
                  <button
                    key={t.id}
                    className="flex w-full items-center justify-between gap-3 border-b px-3 py-2.5 text-left last:border-b-0 hover:bg-accent/50"
                    onClick={() => onSelect(t.id)}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{t.title}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {accountName(accounts, t.from)} → {accountName(accounts, t.to)}
                        {link && (
                          <>
                            {' '}
                            ·{' '}
                            <Badge variant="secondary" className="ml-1 align-middle">
                              {groupName(budgetGroups, link.groupId)}
                            </Badge>
                          </>
                        )}
                        {t.status === 'flagged' && (
                          <>
                            {' '}
                            <Badge variant="destructive" className="ml-1 align-middle">
                              Flagged
                            </Badge>
                          </>
                        )}
                      </div>
                    </div>
                    <div
                      className={cn(
                        'shrink-0 font-medium tabular-nums',
                        hasBaseAccount && (signed < 0 ? 'text-destructive' : 'text-emerald-600')
                      )}
                    >
                      {formatAmount(signed, settings.mainCurrency)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
