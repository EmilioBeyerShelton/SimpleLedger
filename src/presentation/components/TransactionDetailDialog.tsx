// The row-tap dialog — split out of TransactionsPage.tsx. Opens straight
// into a read-only detail view (TransactionDetail); its "Edit" button swaps
// in TransactionForm without closing/reopening the Dialog. "Details" and
// "edit" deliberately live in this one file rather than two, because they
// share that single Dialog instance — mounting them as two independently
// `open`-controlled Dialogs would close-then-reopen (with the accompanying
// animation) every time a person taps "Edit", which is exactly the
// close/reopen flash this component exists to avoid. Also owns the
// delete-confirmation nested Dialog and every store Command this flow
// needs (updateTransaction, deleteTransaction) — TransactionsPage only
// tracks which transaction id is open and hands over the read data.
import { useEffect, useState } from 'react';
import { useLedgerStore } from '@/business/store/useLedgerStore';
import type {
  Account,
  Group,
  GroupTransaction,
  Settings,
  Transaction
} from '@/business/shared/models';
import { TransactionDetail } from '@/presentation/components/TransactionDetail';
import {
  TransactionForm,
  type TransactionFormInitial
} from '@/presentation/components/TransactionForm';
import { ConfirmDialog } from '@/presentation/components/ConfirmDialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@/presentation/components/ui/dialog';
import { toast } from 'sonner';

interface TransactionDetailDialogProps {
  /** `null` keeps the dialog closed; otherwise the id of the transaction to
   * show. Looked up (along with its budget link) from `transactions` /
   * `groupTransactions` here rather than being handed an already-shaped
   * object, so TransactionsPage doesn't need its own copy of that
   * derivation just for this dialog. */
  transactionId: number | null;
  accounts: Account[];
  groups: Group[];
  groupTransactions: GroupTransaction[];
  settings: Settings;
  transactions: Transaction[];
  onClose: () => void;
}

export function TransactionDetailDialog({
  transactionId,
  accounts,
  groups,
  groupTransactions,
  settings,
  transactions,
  onClose
}: TransactionDetailDialogProps) {
  const updateTransaction = useLedgerStore(s => s.updateTransaction);
  const deleteTransaction = useLedgerStore(s => s.deleteTransaction);

  const [isEditing, setIsEditing] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{ id: number; title: string } | null>(null);

  const transaction = transactionId != null ? transactions.find(t => t.id === transactionId) : null;
  const link = transaction
    ? groupTransactions.find(gt => gt.transactionId === transaction.id)
    : null;
  const initial: TransactionFormInitial | null = transaction
    ? { ...transaction, groupId: link ? link.groupId : null, splits: link ? link.splits : null }
    : null;

  // Every row tap opens the dialog fresh in read-only mode — reset whenever
  // the underlying transaction id changes (including to null, i.e. the
  // dialog closing), not just on an explicit "back to details" action, so
  // it can never reopen for a *different* row still in edit mode.
  useEffect(() => {
    setIsEditing(false);
  }, [transactionId]);

  function handleClose() {
    setIsEditing(false);
    onClose();
  }

  return (
    <>
      {/* onOpenAutoFocus is suppressed: the dialog opens straight into the
          read-only detail view, so there's nothing to focus/auto-select —
          switching to TransactionForm afterward (via "Edit") doesn't remount
          the dialog, so this only ever matters once, at the initial open. */}
      <Dialog open={!!transaction} onOpenChange={open => !open && handleClose()}>
        {/* Centered (mobile too) in both modes — matches the desktop
            presentation and gives the dialog a calmer, "card" feel instead
            of the default edge-anchored sheet. `centeredOnMobile` on its
            own already falls back to the top-anchored/drag-to-dismiss
            layout the moment a software keyboard shows up (see
            DialogContent's useKeyboardVisible), which is exactly what edit
            mode needs once its inputs are focused — no extra isEditing
            branching required here. */}
        <DialogContent centeredOnMobile onOpenAutoFocus={e => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>
              {isEditing ? 'Edit expense' : transaction?.title || 'Expense details'}
            </DialogTitle>
          </DialogHeader>
          {initial && !isEditing && (
            <TransactionDetail
              transaction={initial}
              accounts={accounts}
              groups={groups}
              settings={settings}
              onEdit={() => setIsEditing(true)}
              onClose={handleClose}
            />
          )}
          {initial && isEditing && (
            <TransactionForm
              accounts={accounts}
              groups={groups}
              transactions={transactions}
              initial={initial}
              onSave={patch => {
                updateTransaction({ id: initial.id, payload: patch });
                setIsEditing(false);
                toast('Expense updated.');
              }}
              onCancel={() => setIsEditing(false)}
              onDelete={() =>
                // Deliberately don't close the edit dialog here — Radix
                // Dialogs nest cleanly (each has its own portal + focus/
                // escape layer), so the confirm dialog just stacks on top of
                // it. Canceling the confirm leaves the edit dialog open
                // underneath; confirming closes both together below.
                setPendingDelete({ id: initial.id, title: initial.title })
              }
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!pendingDelete}
        onOpenChange={open => !open && setPendingDelete(null)}
        title={pendingDelete ? `Delete "${pendingDelete.title}"?` : 'Delete expense?'}
        description="This cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => {
          if (!pendingDelete) return;
          deleteTransaction(pendingDelete.id);
          handleClose();
          toast('Expense deleted.');
        }}
      />
    </>
  );
}
