// Port of js/components/AccountForm.js — shared by "+ Add account" and the
// accounts list's edit dialog.
import { useMemo, useState } from 'react';
import type { Account, AccountFormPayload } from '@/business/shared/models';
import { normalizeAccountId, suggestAccountPaths } from '@/business/ledger';
import { Input } from '@/presentation/components/ui/input';
import { Label } from '@/presentation/components/ui/label';
import { Button } from '@/presentation/components/ui/button';
import { Checkbox } from '@/presentation/components/ui/checkbox';

interface AccountFormProps {
  accounts: Account[];
  initial?: Account | null;
  /** Pre-fills the Title field for a brand-new account — e.g. when this
   * form is opened from an account picker's "Add <text> as a new account"
   * trigger (see AccountPicker.tsx / TransactionForm.tsx). Ignored once
   * `initial` is set (editing an existing account takes its title, not
   * this hint). */
  initialTitle?: string;
  isDefault: boolean;
  onSave: (payload: AccountFormPayload) => void;
  onCancel: () => void;
  onDelete?: () => void;
}

export function AccountForm({
  accounts,
  initial,
  initialTitle,
  isDefault,
  onSave,
  onCancel,
  onDelete
}: AccountFormProps) {
  const isEdit = !!initial;
  const [title, setTitle] = useState(initial ? initial.title : (initialTitle ?? ''));
  const [idText, setIdText] = useState(initial ? initial.id : '');
  const [makeDefault, setMakeDefault] = useState(!!isDefault);
  const [error, setError] = useState('');
  const [pathOpen, setPathOpen] = useState(false);

  // Depth-scoped path suggestions (see @/business/ledger's accountPath
  // query for the algorithm) — recomputed as the user types, so the list
  // always matches only the segment currently being typed. A pure
  // function call, not a store read: `accounts` is already a prop this
  // component was handed, same as normalizeAccountId below.
  const pathSuggestions = useMemo(
    () => suggestAccountPaths({ accounts, input: idText }),
    [accounts, idText]
  );

  function selectPathSuggestion(path: string) {
    setIdText(path);
    setPathOpen(false);
  }

  // Clicking the "…" hint on an infix node drills in one level instead of
  // committing that node itself — same as typing the "." by hand — so the
  // dropdown immediately re-filters to its children.
  function expandPathSuggestion(path: string) {
    setIdText(path + '.');
    setPathOpen(true);
  }

  function handlePathBlur() {
    // Same trick as AccountPicker: delay the close so a click on a
    // suggestion (which blurs the input first) still registers.
    setTimeout(() => setPathOpen(false), 120);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const trimmedTitle = title.trim();
    const id = normalizeAccountId(idText);
    if (!trimmedTitle) {
      setError('Title is required.');
      return;
    }
    if (!id) {
      setError('Give the account a path, e.g. expenses.groceries.edeka');
      return;
    }

    const clash = accounts.find(a => a.id === id && (!isEdit || a.id !== initial!.id));
    if (clash) {
      setError(`An account with the path "${id}" already exists.`);
      return;
    }

    onSave({ title: trimmedTitle, id, oldId: isEdit ? initial!.id : null, makeDefault });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="a-title">Title</Label>
        <Input
          id="a-title"
          placeholder="e.g. EDEKA"
          value={title}
          onChange={e => setTitle(e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="a-id">Path</Label>
        <div className="relative">
          <Input
            id="a-id"
            placeholder="e.g. expenses.groceries.edeka"
            value={idText}
            autoComplete="off"
            onFocus={() => setPathOpen(true)}
            onChange={e => {
              setIdText(e.target.value);
              setPathOpen(true);
            }}
            onBlur={handlePathBlur}
          />
          {pathOpen && pathSuggestions.length > 0 && (
            <div className="absolute z-40 mt-1 max-h-48 w-full overflow-y-auto rounded-md border bg-popover shadow-md">
              {pathSuggestions.map(s => (
                <div
                  key={s.path}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-sm hover:bg-accent"
                >
                  <span
                    className="flex-1 cursor-pointer"
                    onMouseDown={e => {
                      e.preventDefault();
                      selectPathSuggestion(s.path);
                    }}
                  >
                    {s.path}
                  </span>
                  {s.hasChildren && (
                    <span
                      className="cursor-pointer px-1 text-muted-foreground hover:text-foreground"
                      onMouseDown={e => {
                        e.preventDefault();
                        expandPathSuggestion(s.path);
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
      </div>

      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={makeDefault} onCheckedChange={c => setMakeDefault(c === true)} />
        Default account (used as "From" on new expenses)
      </label>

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
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit">{isEdit ? 'Save changes' : 'Add account'}</Button>
        </div>
      </div>
    </form>
  );
}
