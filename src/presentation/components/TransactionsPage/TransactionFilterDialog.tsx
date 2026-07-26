// Filter/sort dialog for TransactionsPage.tsx — split out because that page
// was accumulating too much unrelated JSX. Purely presentational: all filter
// state (sortOrder, filterFrom, ...) still lives in TransactionsPage, which
// hands it down and gets individual on*Change callbacks back, the same shape
// TransactionForm/AddTransactionDialog already use elsewhere.
import type { Account, Group } from '@/business/shared/models';
import { AccountPicker } from '@/presentation/components/AccountPicker';
import { Button } from '@/presentation/components/ui/button';
import { Input } from '@/presentation/components/ui/input';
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

interface TransactionFilterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: Account[];
  groups: Group[];
  sortOrder: 'asc' | 'desc';
  onSortOrderChange: (order: 'asc' | 'desc') => void;
  filterFrom: string;
  onFilterFromChange: (value: string) => void;
  filterTo: string;
  onFilterToChange: (value: string) => void;
  filterDateFrom: string;
  onFilterDateFromChange: (value: string) => void;
  filterDateTo: string;
  onFilterDateToChange: (value: string) => void;
  filterGroupId: string;
  onFilterGroupIdChange: (value: string) => void;
  onClear: () => void;
}

export function TransactionFilterDialog({
  open,
  onOpenChange,
  accounts,
  groups,
  sortOrder,
  onSortOrderChange,
  filterFrom,
  onFilterFromChange,
  filterTo,
  onFilterToChange,
  filterDateFrom,
  onFilterDateFromChange,
  filterDateTo,
  onFilterDateToChange,
  filterGroupId,
  onFilterGroupIdChange,
  onClear
}: TransactionFilterDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
                onClick={() => onSortOrderChange('desc')}
              >
                Newest first
              </Button>
              <Button
                type="button"
                variant={sortOrder === 'asc' ? 'default' : 'outline'}
                size="sm"
                onClick={() => onSortOrderChange('asc')}
              >
                Oldest first
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">From account</span>
              <AccountPicker
                accounts={accounts}
                value={filterFrom}
                onChange={onFilterFromChange}
                placeholder="Any account"
                allowClear
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">To account</span>
              <AccountPicker
                accounts={accounts}
                value={filterTo}
                onChange={onFilterToChange}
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
                onChange={e => onFilterDateFromChange(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">To date</span>
              <Input
                type="date"
                value={filterDateTo}
                onChange={e => onFilterDateToChange(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Budget</span>
            <Select
              value={filterGroupId || '__any'}
              onValueChange={v => onFilterGroupIdChange(v === '__any' ? '' : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Any budget" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__any">Any budget</SelectItem>
                {groups.map(g => (
                  <SelectItem key={g.id} value={String(g.id)}>
                    {g.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between pt-1">
            <Button type="button" variant="ghost" onClick={onClear}>
              Clear filters
            </Button>
            <Button type="button" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
