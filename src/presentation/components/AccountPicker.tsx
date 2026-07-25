// Direct port of js/components/AccountPicker.js: a text input that doubles
// as a select. Typing filters by title OR id path, clicking a result
// selects it, blurring with an exact match auto-selects, blurring with no
// match reverts. Kept as a hand-rolled combobox (rather than the shadcn
// Command/Popover pair) to preserve the exact behavior of the original —
// notably the mousedown-before-blur trick for touch/mobile reliability.
import { useEffect, useRef, useState } from 'react';
import type { Account } from '@/business/shared/models';
import { cn } from '@/infrastructure/utils/cn';
import { Input } from '@/presentation/components/ui/input';
import { Button } from '@/presentation/components/ui/button';
import { Plus } from 'lucide-react';

// Mobile breakpoint check, matching Tailwind's default `md` (768px) and
// ui/dialog.tsx's own `isDesktopViewport()` — gates the scroll-into-view
// behavior below to mobile, where a software keyboard can plausibly cover
// the input/list; desktop has no keyboard-driven viewport shrinkage to
// account for, and its dropdown already fits comfortably.
function isMobileViewport(): boolean {
  return typeof window !== 'undefined' && !window.matchMedia('(min-width: 768px)').matches;
}

interface AccountPickerProps {
  accounts: Account[];
  value: string | null;
  onChange: (id: string) => void;
  placeholder?: string;
  inputId?: string;
  allowClear?: boolean;
  /** When provided, two triggers appear for creating a new account without
   * leaving the caller's dialog: a small "+" button beside the input, and a
   * row at the bottom of the dropdown (handed the current search text as a
   * hint). Neither creates the account itself — the caller owns that flow
   * (see TransactionForm.tsx) so it can decide what happens afterward, e.g.
   * auto-selecting the newly created account. */
  onAddNew?: (queryHint: string) => void;
}

export function AccountPicker({
  accounts,
  value,
  onChange,
  placeholder,
  inputId,
  allowClear,
  onAddNew
}: AccountPickerProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const acc = accounts.find(a => a.id === value);
    setQuery(acc ? acc.title : '');
  }, [value, accounts]);

  // Mobile only: opening the picker can leave the input — and especially
  // the suggestion list below it — underneath the software keyboard once
  // it animates in, since nothing here is `position: fixed`/anchored the
  // way a native picker would be. Scrolls the input+list wrapper into view
  // as soon as it opens, then again once the keyboard finishes resizing
  // the visual viewport (the first call typically runs before that resize
  // has happened yet, so it can undershoot). `block: 'nearest'` on the
  // wrapper — input first, list second within it — means the input's own
  // visibility wins whenever the whole wrapper doesn't fit: the browser
  // brings the near (top) edge into view first, so the list only shows as
  // much of itself as fits without pushing the input back out of view.
  useEffect(() => {
    if (!open || !isMobileViewport()) return;
    function scrollIntoView() {
      containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    scrollIntoView();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', scrollIntoView);
    return () => vv?.removeEventListener('resize', scrollIntoView);
  }, [open]);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? accounts.filter(a => a.id.toLowerCase().includes(q) || a.title.toLowerCase().includes(q))
    : accounts;

  function selectAccount(a: Account) {
    onChange(a.id);
    setQuery(a.title);
    setOpen(false);
  }

  function clearSelection() {
    onChange('');
    setQuery('');
    setOpen(false);
  }

  function handleBlur() {
    setTimeout(() => {
      const typed = query.trim().toLowerCase();
      if (allowClear && !typed) {
        onChange('');
        setOpen(false);
        return;
      }
      const exact = accounts.find(
        a => a.id.toLowerCase() === typed || a.title.toLowerCase() === typed
      );
      if (exact) {
        onChange(exact.id);
        setQuery(exact.title);
      } else {
        const current = accounts.find(a => a.id === value);
        setQuery(current ? current.title : '');
      }
      setOpen(false);
    }, 120);
  }

  return (
    <div className="flex items-center gap-1.5">
      <div ref={containerRef} className="relative flex-1">
        <Input
          type="text"
          id={inputId}
          placeholder={placeholder}
          value={query}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={e => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onBlur={handleBlur}
        />
        {open && (
          <div className="absolute z-40 mt-1 max-h-64 w-full overflow-y-auto rounded-md border bg-popover shadow-md md:max-h-96">
            {allowClear && (
              <div
                className="cursor-pointer px-3 py-2 text-sm text-muted-foreground hover:bg-accent"
                onMouseDown={e => {
                  e.preventDefault();
                  clearSelection();
                }}
              >
                Any account
              </div>
            )}
            {filtered.length === 0 && (
              <div className="px-3 py-2 text-sm text-muted-foreground">No matching accounts</div>
            )}
            {filtered.slice(0, 40).map(a => (
              <div
                key={a.id}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm hover:bg-accent',
                  a.id === value && 'bg-accent'
                )}
                onMouseDown={e => {
                  e.preventDefault();
                  selectAccount(a);
                }}
              >
                <span className="font-medium">{a.title}</span>
                <span className="truncate text-xs text-muted-foreground">{a.id}</span>
              </div>
            ))}
            {onAddNew && (
              <div
                className="flex cursor-pointer items-center gap-1.5 border-t px-3 py-2 text-sm text-primary hover:bg-accent"
                onMouseDown={e => {
                  e.preventDefault();
                  setOpen(false);
                  onAddNew(query);
                }}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                {query.trim() ? `Add "${query.trim()}" as a new account` : 'Add new account'}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
