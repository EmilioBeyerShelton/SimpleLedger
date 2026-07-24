// Read-only detail view shown when a transaction row is tapped, before the
// user opts into editing it. Lives inside the same Dialog as TransactionForm
// (see TransactionsPage.tsx) — clicking "Edit" swaps this out for the form
// without closing the dialog; "Close" dismisses it.
import { useState } from 'react';
import type { Account, Group, Settings } from '@/types/ledger';
import type { TransactionFormInitial } from '@/components/TransactionForm';
import { accountName, formatAmount, formatDate, groupName } from '@/lib/utils/format';
import { getSignedAmount } from '@/domains/ledger';
import { ZoomableImage } from '@/components/ZoomableImage';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TransactionDetailProps {
  transaction: TransactionFormInitial;
  accounts: Account[];
  groups: Group[];
  settings: Settings;
  onEdit: () => void;
  onClose: () => void;
}

export function TransactionDetail({
  transaction,
  accounts,
  groups,
  settings,
  onEdit,
  onClose
}: TransactionDetailProps) {
  const [showPhoto, setShowPhoto] = useState(false);
  const hasGroup = transaction.groupId != null;
  const hasBaseAccount = !!settings.baseAssetAccountId;
  const signed = getSignedAmount({ transaction, baseAssetAccountId: settings.baseAssetAccountId });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex w-fit items-center gap-1.5 self-center text-sm text-muted-foreground">
        <Calendar className="h-4 w-4" />
        {formatDate(transaction.date)}
      </div>

      <div className="flex flex-col items-center gap-1 text-center">
        <div className="text-lg font-semibold">{transaction.title}</div>
        <div
          className={cn(
            'text-2xl font-semibold tabular-nums',
            hasBaseAccount && (signed < 0 ? 'text-destructive' : 'text-emerald-600')
          )}
        >
          {formatAmount(signed, settings.mainCurrency)}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">From</span>
          <span>{accountName(accounts, transaction.from)}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">To</span>
          <span>{accountName(accounts, transaction.to)}</span>
        </div>
      </div>

      {hasGroup && (
        <div className="flex flex-col gap-2 rounded-md bg-muted p-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Split with</span>
            <Badge variant="secondary">{groupName(groups, transaction.groupId!)}</Badge>
          </div>
          {transaction.splits && transaction.splits.length > 0 && (
            <div className="flex flex-col gap-1">
              {transaction.splits.map(s => (
                <div key={s.member} className="flex justify-between text-sm">
                  <span>{s.member}</span>
                  <span className="tabular-nums">
                    {formatAmount(s.amount, settings.mainCurrency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {transaction.photo && (
        <button
          type="button"
          onClick={() => setShowPhoto(true)}
          className="mx-auto block h-24 w-24 overflow-hidden rounded-md border"
        >
          <img
            src={transaction.photo}
            alt="Expense receipt"
            className="h-full w-full object-cover"
          />
        </button>
      )}

      {/* Always side-by-side (never stacks at narrow widths), matching
          TransactionForm's own footer — "Edit" bottom-left, "Close"
          bottom-right, as requested. */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <Button type="button" variant="outline" onClick={onEdit}>
          Edit
        </Button>
        <Button type="button" onClick={onClose}>
          Close
        </Button>
      </div>

      {transaction.photo && (
        <Dialog open={showPhoto} onOpenChange={setShowPhoto}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Receipt photo</DialogTitle>
            </DialogHeader>
            <ZoomableImage
              src={transaction.photo}
              alt="Expense receipt"
              className="h-[70vh] w-full rounded-md bg-muted"
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
