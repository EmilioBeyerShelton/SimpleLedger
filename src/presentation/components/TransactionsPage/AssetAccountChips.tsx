// Quick-filter chips for the base asset account's own subtree — split out
// of TransactionsPage.tsx. Ranks by most-frequently-selected (see
// getAssetAccountChips); renders nothing when there are no chips to show.
// The toggle behavior (tapping the already-selected chip clears it) and the
// recordAccountChipSelection Command call both stay in TransactionsPage —
// dispatching a Command is a page-level concern, not this component's.
import { useMemo } from 'react';
import type { Account, Settings } from '@/business/shared/models';
import { getAssetAccountChips } from '@/business/ledger';
import { cn } from '@/infrastructure/utils/cn';

interface AssetAccountChipsProps {
  accounts: Account[];
  settings: Settings;
  selectedId: string;
  onSelect: (accountId: string) => void;
}

export function AssetAccountChips({
  accounts,
  settings,
  selectedId,
  onSelect
}: AssetAccountChipsProps) {
  const chips = useMemo(
    () =>
      getAssetAccountChips({
        accounts,
        baseAssetAccountId: settings.baseAssetAccountId,
        chipCounts: settings.accountChipCounts,
        defaultAccountId: settings.defaultAccountId
      }),
    [accounts, settings.baseAssetAccountId, settings.accountChipCounts, settings.defaultAccountId]
  );

  if (chips.length === 0) return null;

  return (
    <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {chips.map(a => (
        <button
          key={a.id}
          type="button"
          onClick={() => onSelect(a.id)}
          className={cn(
            'shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition-colors',
            selectedId === a.id
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-input bg-background hover:bg-accent'
          )}
        >
          {a.title}
        </button>
      ))}
    </div>
  );
}
