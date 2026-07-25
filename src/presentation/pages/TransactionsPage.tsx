// Port of js/components/HistoryView.js — the "Transactions" tab: search,
// filters, and the date-grouped list. The add/detail/edit dialogs
// themselves live in AddTransactionDialog.tsx / TransactionDetailDialog.tsx
// — this page just tracks which one (if any) is open.
import { useMemo, useState } from 'react';
import { useLedgerStore } from '@/business/store/useLedgerStore';
import { accountName, dayGroupLabel, formatAmount, groupName } from '@/infrastructure/utils/format';
import { getAssetAccountChips, getSignedAmount } from '@/business/ledger';
import { cn } from '@/infrastructure/utils/cn';
import { AccountPicker } from '@/presentation/components/AccountPicker';
import { AddTransactionDialog } from '@/presentation/components/AddTransactionDialog';
import { TransactionDetailDialog } from '@/presentation/components/TransactionDetailDialog';
import { Button } from '@/presentation/components/ui/button';
import { Input } from '@/presentation/components/ui/input';
import { Badge } from '@/presentation/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@/presentation/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/presentation/components/ui/select';
import { Filter, Plus } from 'lucide-react';
import type { Transaction } from '@/business/shared/models';

// One group per calendar day — rendered as its own bordered card with the
// day's label ("Today" / "Yesterday" / a formatted date) above it.
interface TxGroup {
  date: string;
  label: string;
  transactions: Transaction[];
}

export default function TransactionsPage() {
  const data = useLedgerStore(s => s.data)!;
  const recordAccountChipSelection = useLedgerStore(s => s.recordAccountChipSelection);

  // Which transaction's detail/edit dialog is open — see
  // TransactionDetailDialog.tsx, which owns everything else about that flow
  // (view/edit toggle, delete confirmation, the Commands it needs).
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [showFilter, setShowFilter] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [filterGroupId, setFilterGroupId] = useState('');

  const linkByTxId = useMemo(() => {
    const map = new Map<number, (typeof data.groupTransactions)[number]>();
    data.groupTransactions.forEach(gt => map.set(gt.transactionId, gt));
    return map;
  }, [data.groupTransactions]);

  // Quick-filter chips for the base asset account's own subtree (see
  // getAssetAccountChips) — most-frequently-selected first.
  const assetChips = useMemo(
    () =>
      getAssetAccountChips({
        accounts: data.accounts,
        baseAssetAccountId: data.settings.baseAssetAccountId,
        chipCounts: data.settings.accountChipCounts,
        defaultAccountId: data.settings.defaultAccountId
      }),
    [
      data.accounts,
      data.settings.baseAssetAccountId,
      data.settings.accountChipCounts,
      data.settings.defaultAccountId
    ]
  );

  function handleChipClick(accountId: string) {
    if (filterFrom === accountId) {
      setFilterFrom('');
      return;
    }
    setFilterFrom(accountId);
    recordAccountChipSelection(accountId);
  }

  const sorted = useMemo(() => {
    const dir = sortOrder === 'asc' ? 1 : -1;
    return [...data.transactions].sort(
      (a, b) => dir * (a.date || '').localeCompare(b.date || '') || dir * (a.id - b.id)
    );
  }, [data.transactions, sortOrder]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sorted.filter(t => {
      if (filterFrom && t.from !== filterFrom) return false;
      if (filterTo && t.to !== filterTo) return false;
      if (filterDateFrom && t.date < filterDateFrom) return false;
      if (filterDateTo && t.date > filterDateTo) return false;
      if (
        filterGroupId &&
        (!linkByTxId.get(t.id) || linkByTxId.get(t.id)!.groupId !== Number(filterGroupId))
      )
        return false;
      if (q) {
        const fromName = accountName(data.accounts, t.from).toLowerCase();
        const toName = accountName(data.accounts, t.to).toLowerCase();
        const matches =
          t.title.toLowerCase().includes(q) ||
          String(t.from).toLowerCase().includes(q) ||
          String(t.to).toLowerCase().includes(q) ||
          fromName.includes(q) ||
          toName.includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [
    sorted,
    searchQuery,
    filterFrom,
    filterTo,
    filterDateFrom,
    filterDateTo,
    filterGroupId,
    data.accounts,
    linkByTxId
  ]);

  const groups = useMemo(() => {
    const today = new Date();
    const out: TxGroup[] = [];
    let current: TxGroup | null = null;
    filtered.forEach(t => {
      if (!current || current.date !== t.date) {
        current = {
          date: t.date,
          label: dayGroupLabel(t.date, today),
          transactions: []
        };
        out.push(current);
      }
      current.transactions.push(t);
    });
    return out;
  }, [filtered]);

  const activeFilterCount = [
    filterFrom,
    filterTo,
    filterDateFrom,
    filterDateTo,
    filterGroupId
  ].filter(Boolean).length;

  function clearFilters() {
    setFilterFrom('');
    setFilterTo('');
    setFilterDateFrom('');
    setFilterDateTo('');
    setFilterGroupId('');
  }

  return (
    // `h-full` + `min-h-0`: fills exactly the height App.tsx's `<main>`
    // gives this page (see App.tsx's comment on its Outlet wrapper), and
    // `min-h-0` overrides a flex item's default `min-height: auto` —
    // without it, the list below would just grow this container to fit
    // all its content instead of activating its own scrollbar. The header
    // block right below is a normal (non-scrolling, non-sticky) flex
    // item, so it can never move independently of the rest of the page —
    // only the list section has `overflow-y-auto`.
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-col gap-4 p-4 pb-0">
        <div className="flex items-center gap-2">
          <Input
            placeholder="Search title, from, or to…"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          <Button
            variant={activeFilterCount > 0 ? 'default' : 'outline'}
            size="icon"
            className="relative shrink-0"
            onClick={() => setShowFilter(true)}
          >
            <Filter className="h-4 w-4" />
            {activeFilterCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] text-destructive-foreground">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>
        {assetChips.length > 0 && (
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {assetChips.map(a => (
              <button
                key={a.id}
                type="button"
                onClick={() => handleChipClick(a.id)}
                className={cn(
                  'shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  filterFrom === a.id
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-input bg-background hover:bg-accent'
                )}
              >
                {a.title}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center justify-center">
          <Button size="sm" className="hidden md:inline-flex" onClick={() => setShowAdd(true)}>
            <Plus className="mr-1 h-4 w-4" />
            Add expense
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {data.transactions.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No expenses yet. Tap "Add expense" to create your first one.
          </p>
        )}
        {data.transactions.length > 0 && filtered.length === 0 && (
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
                  const hasBaseAccount = !!data.settings.baseAssetAccountId;
                  const signed = getSignedAmount({
                    transaction: t,
                    baseAssetAccountId: data.settings.baseAssetAccountId
                  });
                  return (
                    <button
                      key={t.id}
                      className="flex w-full items-center justify-between gap-3 border-b px-3 py-2.5 text-left last:border-b-0 hover:bg-accent/50"
                      onClick={() => setEditingId(t.id)}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{t.title}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {accountName(data.accounts, t.from)} → {accountName(data.accounts, t.to)}
                          {link && (
                            <>
                              {' '}
                              ·{' '}
                              <Badge variant="secondary" className="ml-1 align-middle">
                                {groupName(data.groups, link.groupId)}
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
                        {formatAmount(signed, data.settings.mainCurrency)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Floating "add expense" button — mobile only (BottomNav is a real
          bottom bar there); hovers above it over the list. Hidden at md:
          and up, where the header's text button (above) takes over,
          matching BottomNav's own mobile/desktop split. */}
      <Button
        size="icon"
        className="fixed bottom-24 right-4 z-40 h-14 w-14 rounded-full shadow-lg md:hidden"
        onClick={() => setShowAdd(true)}
        aria-label="Add expense"
      >
        <Plus className="h-6 w-6" />
      </Button>

      <TransactionDetailDialog
        transactionId={editingId}
        accounts={data.accounts}
        groups={data.groups}
        groupTransactions={data.groupTransactions}
        settings={data.settings}
        transactions={data.transactions}
        onClose={() => setEditingId(null)}
      />

      <AddTransactionDialog
        open={showAdd}
        onOpenChange={setShowAdd}
        accounts={data.accounts}
        groups={data.groups}
        settings={data.settings}
        transactions={data.transactions}
      />

      <Dialog open={showFilter} onOpenChange={setShowFilter}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Filter expenses</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Sort by date</span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={sortOrder === 'desc' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSortOrder('desc')}
                >
                  Newest first
                </Button>
                <Button
                  type="button"
                  variant={sortOrder === 'asc' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSortOrder('asc')}
                >
                  Oldest first
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">From account</span>
                <AccountPicker
                  accounts={data.accounts}
                  value={filterFrom}
                  onChange={setFilterFrom}
                  placeholder="Any account"
                  allowClear
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">To account</span>
                <AccountPicker
                  accounts={data.accounts}
                  value={filterTo}
                  onChange={setFilterTo}
                  placeholder="Any account"
                  allowClear
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">From date</span>
                <Input
                  type="date"
                  value={filterDateFrom}
                  onChange={e => setFilterDateFrom(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">To date</span>
                <Input
                  type="date"
                  value={filterDateTo}
                  onChange={e => setFilterDateTo(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Budget</span>
              <Select
                value={filterGroupId || '__any'}
                onValueChange={v => setFilterGroupId(v === '__any' ? '' : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Any budget" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__any">Any budget</SelectItem>
                  {data.groups.map(g => (
                    <SelectItem key={g.id} value={String(g.id)}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between pt-1">
              <Button type="button" variant="ghost" onClick={clearFilters}>
                Clear filters
              </Button>
              <Button type="button" onClick={() => setShowFilter(false)}>
                Done
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
