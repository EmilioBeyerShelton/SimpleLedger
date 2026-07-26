import { useMemo, useState } from 'react';
import { useLedgerStore } from '@/business/store/useLedgerStore';
import { accountName, dayGroupLabel } from '@/infrastructure/utils/format';
import { AddTransactionDialog } from '@/presentation/components/AddTransactionDialog';
import { TransactionDetailDialog } from '@/presentation/components/TransactionDetailDialog';
import { AssetAccountChips } from '@/presentation/components/TransactionsPage/AssetAccountChips';
import { TransactionFilterDialog } from '@/presentation/components/TransactionsPage/TransactionFilterDialog';
import {
  TransactionList,
  type TxGroup
} from '@/presentation/components/TransactionsPage/TransactionList';
import { Button } from '@/presentation/components/ui/button';
import { Input } from '@/presentation/components/ui/input';
import { Filter, Plus } from 'lucide-react';

export default function TransactionsPage() {
  const data = useLedgerStore(s => s.data)!;
  const recordAccountChipSelection = useLedgerStore(s => s.recordAccountChipSelection);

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
        <AssetAccountChips
          accounts={data.accounts}
          settings={data.settings}
          selectedId={filterFrom}
          onSelect={handleChipClick}
        />
        <div className="flex items-center justify-center">
          <Button size="sm" className="hidden md:inline-flex" onClick={() => setShowAdd(true)}>
            <Plus className="mr-1 h-4 w-4" />
            Add expense
          </Button>
        </div>
      </div>

      <TransactionList
        hasAnyTransactions={data.transactions.length > 0}
        groups={groups}
        accounts={data.accounts}
        budgetGroups={data.groups}
        settings={data.settings}
        linkByTxId={linkByTxId}
        onSelect={setEditingId}
      />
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

      <TransactionFilterDialog
        open={showFilter}
        onOpenChange={setShowFilter}
        accounts={data.accounts}
        groups={data.groups}
        sortOrder={sortOrder}
        onSortOrderChange={setSortOrder}
        filterFrom={filterFrom}
        onFilterFromChange={setFilterFrom}
        filterTo={filterTo}
        onFilterToChange={setFilterTo}
        filterDateFrom={filterDateFrom}
        onFilterDateFromChange={setFilterDateFrom}
        filterDateTo={filterDateTo}
        onFilterDateToChange={setFilterDateTo}
        filterGroupId={filterGroupId}
        onFilterGroupIdChange={setFilterGroupId}
        onClear={clearFilters}
      />
    </div>
  );
}
