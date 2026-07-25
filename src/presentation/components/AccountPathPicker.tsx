// A free-text account-path input with node-level typeahead (see
// @/business/ledger's suggestAccountPaths). Unlike AccountPicker, the
// committed value doesn't have to be a full path some registered Account
// already sits at — any node on the hierarchy (e.g. "assets", not just
// "assets.bank_accounts.checkings") is valid. Used where a setting
// classifies by subtree rather than referencing one specific account.
import { useEffect, useMemo, useState } from 'react';
import type { Account } from '@/business/shared/models';
import { normalizeAccountId, suggestAccountPaths } from '@/business/ledger';
import { Input } from '@/presentation/components/ui/input';

interface AccountPathPickerProps {
  accounts: Account[];
  value: string;
  onChange: (path: string) => void;
  placeholder?: string;
  inputId?: string;
  allowClear?: boolean;
  clearLabel?: string;
}

export function AccountPathPicker({
  accounts,
  value,
  onChange,
  placeholder,
  inputId,
  allowClear,
  clearLabel = 'None'
}: AccountPathPickerProps) {
  const [text, setText] = useState(value);
  const [open, setOpen] = useState(false);

  useEffect(() => setText(value), [value]);

  const suggestions = useMemo(
    () => suggestAccountPaths({ accounts, input: text }),
    [accounts, text]
  );

  function selectSuggestion(path: string) {
    setText(path);
    onChange(path);
    setOpen(false);
  }

  // Clicking the "…" hint on an infix node drills in one level instead of
  // committing that node itself — same as typing the "." by hand — so the
  // dropdown immediately re-filters to its children.
  function expandSuggestion(path: string) {
    setText(path + '.');
    setOpen(true);
  }

  function clearSelection() {
    setText('');
    onChange('');
    setOpen(false);
  }

  function handleBlur() {
    // Same trick as AccountPicker: delay the close so a click on a
    // suggestion (which blurs the input first) still registers.
    setTimeout(() => {
      const normalized = normalizeAccountId(text);
      if (normalized !== value) onChange(normalized);
      else setText(value);
      setOpen(false);
    }, 120);
  }

  return (
    <div className="relative">
      <Input
        id={inputId}
        placeholder={placeholder}
        value={text}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onChange={e => {
          setText(e.target.value);
          setOpen(true);
        }}
        onBlur={handleBlur}
      />
      {open && (suggestions.length > 0 || allowClear) && (
        <div className="absolute z-40 mt-1 max-h-48 w-full overflow-y-auto rounded-md border bg-popover shadow-md">
          {allowClear && (
            <div
              className="cursor-pointer px-3 py-2 text-sm text-muted-foreground hover:bg-accent"
              onMouseDown={e => {
                e.preventDefault();
                clearSelection();
              }}
            >
              {clearLabel}
            </div>
          )}
          {suggestions.map(s => (
            <div
              key={s.path}
              className="flex items-center justify-between gap-2 px-3 py-2 text-sm hover:bg-accent"
            >
              <span
                className="flex-1 cursor-pointer"
                onMouseDown={e => {
                  e.preventDefault();
                  selectSuggestion(s.path);
                }}
              >
                {s.path}
              </span>
              {s.hasChildren && (
                <span
                  className="cursor-pointer px-1 text-muted-foreground hover:text-foreground"
                  onMouseDown={e => {
                    e.preventDefault();
                    expandSuggestion(s.path);
                  }}
                >
                  …
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
