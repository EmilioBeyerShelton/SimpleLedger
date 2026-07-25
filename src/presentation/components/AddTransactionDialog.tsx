// The "Add expense" dialog — split out of TransactionsPage.tsx so the page
// only tracks whether it's open and hands over the read data TransactionForm
// needs. Unlike TransactionForm itself (which only collects input and hands
// the result to `onSave`), this wrapper owns the actual save flow — calling
// the addTransaction Command, toasting, and closing — since none of that is
// input-collection logic TransactionForm should know about, and it isn't
// shared with the edit flow (see TransactionDetailDialog.tsx) the way the
// form markup is.
import { useLedgerStore } from '@/business/store/useLedgerStore';
import type { Account, Group, Settings, Transaction } from '@/business/shared/models';
import { TransactionForm } from '@/presentation/components/TransactionForm';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@/presentation/components/ui/dialog';
import { toast } from 'sonner';

interface AddTransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: Account[];
  groups: Group[];
  settings: Settings;
  transactions: Transaction[];
}

export function AddTransactionDialog({
  open,
  onOpenChange,
  accounts,
  groups,
  settings,
  transactions
}: AddTransactionDialogProps) {
  const addTransaction = useLedgerStore(s => s.addTransaction);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Centered on mobile too (matching TransactionDetailDialog) until a
          software keyboard shows up, at which point DialogContent's own
          `centeredOnMobile` fallback switches it to the standard
          top-anchored/drag-to-dismiss sheet — see useKeyboardVisible in
          ui/dialog.tsx. onOpenAutoFocus is suppressed so Radix's default
          focus target (the first focusable element, i.e. the date button)
          doesn't win a race against TransactionForm's own "focus + select
          Title on mount" effect (see there). */}
      <DialogContent centeredOnMobile onOpenAutoFocus={e => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Add expense</DialogTitle>
        </DialogHeader>
        <TransactionForm
          accounts={accounts}
          groups={groups}
          settings={settings}
          transactions={transactions}
          onSave={tx => {
            addTransaction(tx);
            onOpenChange(false);
            toast('Expense added.');
          }}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
