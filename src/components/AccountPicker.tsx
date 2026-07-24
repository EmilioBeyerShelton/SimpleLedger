// Direct port of js/components/AccountPicker.js: a text input that doubles
// as a select. Typing filters by title OR id path, clicking a result
// selects it, blurring with an exact match auto-selects, blurring with no
// match reverts. Kept as a hand-rolled combobox (rather than the shadcn
// Command/Popover pair) to preserve the exact behavior of the original —
// notably the mousedown-before-blur trick for touch/mobile reliability.
import { useEffect, useState } from "react";
import type { Account } from "@/types/ledger";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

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
  onAddNew,
}: AccountPickerProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const acc = accounts.find((a) => a.id === value);
    setQuery(acc ? acc.title : "");
  }, [value, accounts]);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? accounts.filter(
        (a) =>
          a.id.toLowerCase().includes(q) || a.title.toLowerCase().includes(q),
      )
    : accounts;

  function selectAccount(a: Account) {
    onChange(a.id);
    setQuery(a.title);
    setOpen(false);
  }

  function clearSelection() {
    onChange("");
    setQuery("");
    setOpen(false);
  }

  function handleBlur() {
    setTimeout(() => {
      const typed = query.trim().toLowerCase();
      if (allowClear && !typed) {
        onChange("");
        setOpen(false);
        return;
      }
      const exact = accounts.find(
        (a) => a.id.toLowerCase() === typed || a.title.toLowerCase() === typed,
      );
      if (exact) {
        onChange(exact.id);
        setQuery(exact.title);
      } else {
        const current = accounts.find((a) => a.id === value);
        setQuery(current ? current.title : "");
      }
      setOpen(false);
    }, 120);
  }

  return (
    <div className="flex items-center gap-1.5">
      <div className="relative flex-1">
        <Input
          type="text"
          id={inputId}
          placeholder={placeholder}
          value={query}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onBlur={handleBlur}
        />
        {open && (
          <div className="absolute z-40 mt-1 max-h-64 w-full overflow-y-auto rounded-md border bg-popover shadow-md">
            {allowClear && (
              <div
                className="cursor-pointer px-3 py-2 text-sm text-muted-foreground hover:bg-accent"
                onMouseDown={(e) => {
                  e.preventDefault();
                  clearSelection();
                }}
              >
                Any account
              </div>
            )}
            {filtered.length === 0 && (
              <div className="px-3 py-2 text-sm text-muted-foreground">
                No matching accounts
              </div>
            )}
            {filtered.slice(0, 40).map((a) => (
              <div
                key={a.id}
                className={cn(
                  "flex items-center justify-between gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-accent",
                  a.id === value && "bg-accent",
                )}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectAccount(a);
                }}
              >
                <span className="font-medium">{a.title}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {a.id}
                </span>
              </div>
            ))}
            {onAddNew && (
              <div
                className="flex items-center gap-1.5 border-t px-3 py-2 text-sm cursor-pointer text-primary hover:bg-accent"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setOpen(false);
                  onAddNew(query);
                }}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                {query.trim()
                  ? `Add "${query.trim()}" as a new account`
                  : "Add new account"}
              </div>
            )}
          </div>
        )}
      </div>
      {onAddNew && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          title="Add new account"
          onClick={() => onAddNew(query)}
        >
          <Plus className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
