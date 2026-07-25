// Port of js/components/ExpenseForm.js (renamed from this project's own
// earlier ExpenseForm.tsx) — the add/edit transaction form, shared by
// AddTransactionDialog.tsx and TransactionDetailDialog.tsx's edit mode.
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  Account,
  AccountFormPayload,
  Group,
  Settings,
  Transaction,
  TransactionFormPayload
} from '@/business/shared/models';
import { todayStr, formatDate, accountName } from '@/infrastructure/utils/format';
import { suggestToAccount, rankToAccounts } from '@/business/ledger';
import { splitEqually } from '@/business/budgeting';
import { useLedgerStore } from '@/business/store/useLedgerStore';
import { AccountPicker } from '@/presentation/components/AccountPicker';
import { AccountForm } from '@/presentation/components/AccountForm';
import { PhotoPicker } from '@/presentation/components/PhotoPicker';
import { Input } from '@/presentation/components/ui/input';
import { Label } from '@/presentation/components/ui/label';
import { Button } from '@/presentation/components/ui/button';
import { Checkbox } from '@/presentation/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/presentation/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@/presentation/components/ui/dialog';
import { toast } from 'sonner';
import { Calendar } from 'lucide-react';

const FALLBACK_FROM_ID = 'assets.bank_accounts.checkings';

function defaultAccountId(
  accounts: Account[],
  preferredId: string,
  fallbackIndex: number
): string | null {
  if (accounts.some(a => a.id === preferredId)) return preferredId;
  return accounts[fallbackIndex]?.id ?? accounts[0]?.id ?? null;
}

export interface TransactionFormInitial extends Transaction {
  groupId: number | null;
  splits: { member: string; amount: number }[] | null;
}

interface TransactionFormProps {
  accounts: Account[];
  groups: Group[];
  settings?: Settings;
  /** Transaction history used to auto-suggest the "to" account from the
   * title as the user types (see @/business/ledger's classifyAccount
   * query). Optional — omit it (or pass []) to disable suggestions
   * entirely. */
  transactions?: Transaction[];
  initial?: TransactionFormInitial | null;
  onSave: (payload: TransactionFormPayload) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}

export function TransactionForm({
  accounts,
  groups,
  settings,
  transactions,
  initial,
  onSave,
  onCancel,
  onDelete
}: TransactionFormProps) {
  const isEdit = !!initial;
  const preferredFromId = settings?.defaultAccountId || FALLBACK_FROM_ID;

  const [title, setTitle] = useState(initial ? initial.title : '');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [date, setDate] = useState(initial ? initial.date : todayStr());
  const [from, setFrom] = useState<string | null>(
    initial ? initial.from : defaultAccountId(accounts, preferredFromId, 0)
  );
  // No default "to" account — unlike "from" (which defaults to the
  // configured default account), "to" starts empty so it's either filled
  // in by the title-classifier suggestion below or chosen explicitly by
  // the user; it shouldn't silently default to "expenses" or whatever
  // account happens to be second in the list.
  const [to, setTo] = useState<string | null>(initial ? initial.to : null);
  const [groupId, setGroupId] = useState<string>(
    initial && initial.groupId ? String(initial.groupId) : ''
  );
  const [photo, setPhoto] = useState<string | null>(initial?.photo ?? null);
  const [splitRows, setSplitRows] = useState<
    { member: string; included: boolean; amount: number }[]
  >([]);
  // Only the budget-split section lives behind "more options" now that
  // date/accounts are always visible — default it open only when editing
  // a transaction that's already linked to a budget, so that link is
  // visible without an extra click; otherwise stay collapsed.
  const [showMore, setShowMore] = useState(!!(initial && initial.groupId));
  const [error, setError] = useState('');
  const dateInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  // Add mode only: focus + select the Title field as soon as the form
  // mounts (i.e. every time the Add dialog opens — Radix unmounts Dialog
  // content on close, so this runs fresh each time). Editing skips this;
  // an existing transaction's title isn't the first thing worth touching.
  // AddTransactionDialog pairs this with `onOpenAutoFocus={e =>
  // e.preventDefault()}` so Radix's own default focus target doesn't steal
  // focus back before/after this runs.
  useEffect(() => {
    if (!isEdit) {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tracks which picker's "add new account" trigger was used, and what was
  // typed there (see AccountPicker's onAddNew), so the "Add account" dialog
  // below knows both which field to auto-fill once the new account is
  // saved, and what to pre-fill its own Title field with.
  const [addAccountRequest, setAddAccountRequest] = useState<{
    field: 'from' | 'to';
    hint: string;
  } | null>(null);
  const saveAccount = useLedgerStore(s => s.saveAccount);

  function handleAddAccountSave(payload: AccountFormPayload) {
    const result = saveAccount(payload);
    if (!result.ok) {
      alert(result.error);
      return;
    }
    if (addAccountRequest?.field === 'from') setFrom(payload.id);
    else if (addAccountRequest?.field === 'to') handleToChange(payload.id);
    setAddAccountRequest(null);
    toast('Account added.');
  }

  // "To" account auto-suggestion, from previous transactions with a
  // similar title — see @/business/ledger's classifyAccount query. Never
  // runs while editing an existing transaction (its "to" is already
  // meaningful) or once the user has picked "to" themselves for this form
  // session — the model only ever fills in a field the user hasn't
  // touched yet.
  const [toManuallySet, setToManuallySet] = useState(isEdit);
  const suggestion = useMemo(
    () => (toManuallySet ? null : suggestToAccount({ transactions: transactions ?? [], title })),
    [transactions, title, toManuallySet]
  );

  useEffect(() => {
    if (suggestion && accounts.some(a => a.id === suggestion.accountId)) {
      setTo(suggestion.accountId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggestion]);

  function handleToChange(id: string | null) {
    setToManuallySet(true);
    setTo(id);
  }

  // Dev-only: the full ranked list (not just the best-above-threshold
  // suggestion) so it's possible to see what the classifier is actually
  // scoring while tuning it — `import.meta.env.DEV` is Vite's standard
  // dev-server flag, false in every production build (web, iOS, macOS), so
  // this never ships to users.
  const debugRanked = import.meta.env.DEV
    ? rankToAccounts({ transactions: transactions ?? [], title }).slice(0, 3)
    : [];

  useEffect(() => {
    if (!groupId) {
      setSplitRows([]);
      return;
    }
    const group = groups.find(g => g.id === Number(groupId));
    if (!group) {
      setSplitRows([]);
      return;
    }

    const existing =
      isEdit && initial?.groupId === Number(groupId) && Array.isArray(initial?.splits)
        ? initial!.splits
        : null;

    if (existing) {
      const includedMembers = new Set(existing.map(s => s.member));
      setSplitRows(
        group.members.map(m => ({
          member: m,
          included: includedMembers.has(m),
          amount: existing.find(s => s.member === m)?.amount ?? 0
        }))
      );
    } else {
      const shares = splitEqually({ amount: Number(amount) || 0, members: group.members });
      setSplitRows(shares.map(s => ({ member: s.member, included: true, amount: s.amount })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, groups]);

  function toggleMember(member: string) {
    const next = splitRows.map(r => (r.member === member ? { ...r, included: !r.included } : r));
    const includedMembers = next.filter(r => r.included).map(r => r.member);
    const shares = splitEqually({ amount: Number(amount) || 0, members: includedMembers });
    const shareMap = Object.fromEntries(shares.map(s => [s.member, s.amount]));
    setSplitRows(next.map(r => (r.included ? { ...r, amount: shareMap[r.member] ?? 0 } : r)));
  }

  function setMemberAmount(member: string, val: string) {
    setSplitRows(rows => rows.map(r => (r.member === member ? { ...r, amount: Number(val) } : r)));
  }

  function rebalanceEqually() {
    const includedMembers = splitRows.filter(r => r.included).map(r => r.member);
    const shares = splitEqually({ amount: Number(amount) || 0, members: includedMembers });
    const shareMap = Object.fromEntries(shares.map(s => [s.member, s.amount]));
    setSplitRows(rows =>
      rows.map(r => (r.included ? { ...r, amount: shareMap[r.member] ?? 0 } : r))
    );
  }

  function openDatePicker() {
    const input = dateInputRef.current;
    if (!input) return;
    // `showPicker()` is the purpose-built API for this; fall back to
    // `.click()` (still opens the native picker in most browsers when
    // called from within a real click handler) for the few that don't
    // support it yet.
    if ('showPicker' in input && typeof input.showPicker === 'function') {
      try {
        input.showPicker();
        return;
      } catch {
        // showPicker() throws if the input isn't connected/visible enough
        // in some browsers — fall through to the .click() fallback.
      }
    }
    input.click();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const trimmedTitle = title.trim();
    const amountNum = Number(amount);
    if (!trimmedTitle) {
      setError('Title is required.');
      return;
    }
    if (!amount || Number.isNaN(amountNum) || amountNum <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    if (from === to) {
      setError('"From" and "to" accounts must be different.');
      return;
    }
    if (!from || !to) {
      setError('Choose both a from and to account.');
      return;
    }

    let splits: { member: string; amount: number }[] | null = null;
    if (groupId) {
      const included = splitRows.filter(r => r.included);
      if (!included.length) {
        setError('Select at least one member to split with.');
        return;
      }
      splits = included.map(r => ({ member: r.member, amount: Number(r.amount) || 0 }));
      const sum = splits.reduce((s, r) => s + r.amount, 0);
      if (Math.abs(sum - amountNum) > 0.01) {
        setError(
          `Splits add up to ${sum.toFixed(2)}, but the expense is ${amountNum.toFixed(2)}. Adjust the amounts so they match.`
        );
        return;
      }
    }

    onSave({
      title: trimmedTitle,
      amount: amountNum,
      date: date || todayStr(),
      from,
      to,
      groupId: groupId ? Number(groupId) : null,
      splits,
      photo
    });

    if (!isEdit) {
      setTitle('');
      setAmount('');
      setGroupId('');
      setSplitRows([]);
      setPhoto(null);
      setToManuallySet(false);
    }
  }

  const selectedGroup = groupId ? groups.find(g => g.id === Number(groupId)) : null;

  return (
    // Fragment, not just the <form> — the "add account" Dialog below has to
    // be a sibling of it, not a descendant. Radix renders Dialog content
    // through a portal (so there's no actual nested-<form> HTML either
    // way), but submit is a bubbling event and React replays bubbling along
    // the component tree across portals: if AccountForm's own <form> were
    // nested inside this one, submitting it would also bubble up and fire
    // this form's onSubmit, incorrectly saving the transaction too.
    <>
      <form className="flex flex-col gap-2" onSubmit={handleSubmit}>
        <button
          type="button"
          onClick={openDatePicker}
          className="my-2 flex w-fit items-center gap-1.5 self-center text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <Calendar className="h-4 w-4" />
          {formatDate(date) || 'Set date'}
          <input
            ref={dateInputRef}
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="h-0 w-0 opacity-0"
            tabIndex={-1}
            aria-label="Date"
          />
        </button>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-title">Title</Label>
          <Input
            id="f-title"
            ref={titleInputRef}
            placeholder="e.g. Groceries"
            value={title}
            onChange={e => setTitle(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-amount">Amount</Label>
          <Input
            id="f-amount"
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={e => setAmount(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="f-from">From account</Label>
            <AccountPicker
              inputId="f-from"
              accounts={accounts}
              value={from}
              onChange={setFrom}
              placeholder="Type or pick an account"
              onAddNew={hint => setAddAccountRequest({ field: 'from', hint })}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="f-to">To account</Label>
            <AccountPicker
              inputId="f-to"
              accounts={accounts}
              value={to}
              onChange={handleToChange}
              placeholder="Type or pick an account"
              onAddNew={hint => setAddAccountRequest({ field: 'to', hint })}
            />
            {suggestion && suggestion.accountId === to && (
              <span className="text-xs text-muted-foreground">
                Suggested from previous expenses — pick a different account to override.
              </span>
            )}
            {import.meta.env.DEV && debugRanked.length > 0 && (
              <div className="mt-1 rounded-md border border-dashed p-2 text-xs text-muted-foreground">
                <div className="mb-1 font-medium uppercase tracking-wide">
                  Dev: classifier suggestions
                </div>
                {debugRanked.map((r, i) => (
                  <div key={r.accountId} className="flex justify-between tabular-nums">
                    <span>
                      {i + 1}. {accountName(accounts, r.accountId)}
                    </span>
                    <span>{(r.confidence * 100).toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Photo</Label>
          <PhotoPicker value={photo} onChange={setPhoto} />
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="justify-start px-0"
          onClick={() => setShowMore(s => !s)}
        >
          {showMore ? '– Fewer options' : '+ Split with a budget'}
        </Button>

        {showMore && (
          <div className="flex flex-col gap-4 rounded-md border p-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="f-group">Split with budget</Label>
              <Select
                value={groupId || '__none'}
                onValueChange={v => setGroupId(v === '__none' ? '' : v)}
              >
                <SelectTrigger id="f-group">
                  <SelectValue placeholder="No split" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">No split</SelectItem>
                  {groups.map(g => (
                    <SelectItem key={g.id} value={String(g.id)}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedGroup && (
              <div className="flex flex-col gap-2 rounded-md bg-muted p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Split among {selectedGroup.name}</span>
                  <Button type="button" variant="ghost" size="sm" onClick={rebalanceEqually}>
                    Split equally
                  </Button>
                </div>
                {splitRows.map(row => (
                  <div key={row.member} className={cnRow(row.included)}>
                    <label className="flex flex-1 items-center gap-2 text-sm">
                      <Checkbox
                        checked={row.included}
                        onCheckedChange={() => toggleMember(row.member)}
                      />
                      {row.member}
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      className="w-24"
                      disabled={!row.included}
                      value={row.amount}
                      onChange={e => setMemberAmount(row.member, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          {isEdit && onDelete ? (
            <Button type="button" variant="destructive" onClick={onDelete}>
              Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            )}
            <Button type="submit">{isEdit ? 'Save changes' : 'Add expense'}</Button>
          </div>
        </div>
      </form>

      <Dialog
        open={addAccountRequest !== null}
        onOpenChange={open => !open && setAddAccountRequest(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add account</DialogTitle>
          </DialogHeader>
          <AccountForm
            accounts={accounts}
            isDefault={false}
            initialTitle={addAccountRequest?.hint ?? ''}
            onSave={handleAddAccountSave}
            onCancel={() => setAddAccountRequest(null)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function cnRow(included: boolean) {
  return `flex items-center gap-3 ${included ? '' : 'opacity-50'}`;
}
