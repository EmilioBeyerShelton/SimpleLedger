// Port of js/components/AccountsView.js — account list, balances, default marker.
import { useState } from 'react';
import { useLedgerStore } from '@/business/store/useLedgerStore';
import { formatAmount } from '@/infrastructure/utils/format';
import { getAccountBalance } from '@/business/ledger';
import { AccountForm } from '@/presentation/components/AccountForm';
import { Button } from '@/presentation/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@/presentation/components/ui/dialog';
import { Plus, Star } from 'lucide-react';
import { cn } from '@/infrastructure/utils/cn';
import { toast } from 'sonner';

export default function AccountsPage() {
  const data = useLedgerStore(s => s.data)!;
  const saveAccount = useLedgerStore(s => s.saveAccount);
  const deleteAccount = useLedgerStore(s => s.deleteAccount);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const defaultId = data.settings.defaultAccountId;
  const sorted = [...data.accounts].sort((a, b) => a.id.localeCompare(b.id));
  const editing = editingId != null ? data.accounts.find(a => a.id === editingId) : null;

  function handleSave(patch: Parameters<typeof saveAccount>[0]) {
    const result = saveAccount(patch);
    if (!result.ok) {
      alert(result.error);
      return false;
    }
    return true;
  }

  function handleDelete(id: string) {
    const acc = data.accounts.find(a => a.id === id);
    if (!acc) return;
    const result = deleteAccount(id);
    if (!result.ok) {
      alert(result.reason);
      return;
    }
    setEditingId(null);
    toast(`Deleted "${acc.title}".`);
  }

  return (
    // Same fixed-header/scrolling-body split as TransactionsPage (see its
    // file comment / ARCHITECTURE.md "Routing") — title/add-button/intro
    // text stay put, only the account list scrolls.
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-col gap-4 p-4 pb-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Accounts</h2>
          <Button size="sm" onClick={() => setShowAdd(true)}>
            <Plus className="mr-1 h-4 w-4" />
            Add account
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Money always moves from one account to another — accounts are also categories. The path
          (e.g. <code className="rounded bg-muted px-1 py-0.5">expenses.groceries.edeka</code>) is
          what you filter and pick against when adding an expense; the title is just what's shown.
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <div className="flex flex-col">
          {sorted.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">No accounts yet.</p>
          )}
          {sorted.map(a => {
            const bal = getAccountBalance({ accountId: a.id, transactions: data.transactions });
            const isDefault = a.id === defaultId;
            return (
              <button
                key={a.id}
                className="flex items-center gap-3 border-b py-2.5 text-left last:border-b-0 hover:bg-accent/50"
                onClick={() => setEditingId(a.id)}
              >
                <Star
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isDefault ? 'fill-amber-400 text-amber-400' : 'text-transparent'
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{a.title}</div>
                  <div className="truncate text-xs text-muted-foreground">{a.id}</div>
                </div>
                <div
                  className={cn(
                    'shrink-0 font-medium tabular-nums',
                    bal < 0 ? 'text-destructive' : bal > 0 && 'text-emerald-600'
                  )}
                >
                  {formatAmount(bal, data.settings.mainCurrency)}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <Dialog open={!!editing} onOpenChange={open => !open && setEditingId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit account</DialogTitle>
          </DialogHeader>
          {editing && (
            <AccountForm
              accounts={data.accounts}
              initial={editing}
              isDefault={editing.id === defaultId}
              onSave={patch => {
                if (handleSave(patch)) {
                  setEditingId(null);
                  toast('Account saved.');
                }
              }}
              onCancel={() => setEditingId(null)}
              onDelete={() => handleDelete(editing.id)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add account</DialogTitle>
          </DialogHeader>
          <AccountForm
            accounts={data.accounts}
            isDefault={false}
            onSave={patch => {
              if (handleSave(patch)) {
                setShowAdd(false);
                toast('Account added.');
              }
            }}
            onCancel={() => setShowAdd(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
