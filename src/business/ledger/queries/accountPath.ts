// Pure queries for the `ledger` Domain's dotted-path account-id format
// rule and its typeahead.
//
// `normalizeAccountId` needs no data at all (it's a transform of whatever
// the user just typed), so it's a plain single-argument function —
// imported directly by Presentation (AccountForm.tsx) while shaping a
// Command payload, and by the saveAccount Command itself (see
// ../commands/saveAccount.ts) to enforce the same rule authoritatively.
// `suggestAccountPaths` needs the existing account list, which
// Presentation already has as a prop — also called directly, no
// repository/factory needed.
import type { Account } from '@/business/shared/models';

export function normalizeAccountId(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9._-]/g, '');
}

export interface SuggestAccountPathsParams {
  accounts: Account[];
  input: string;
}

export interface AccountPathSuggestion {
  path: string;
  /** True when some account sits deeper than `path` on the same branch
   * (i.e. `path` is an infix node, not a leaf) — callers use this to show
   * a "…" hint that picking `path` still covers a whole subtree. */
  hasChildren: boolean;
}

function pathHasChildren(accounts: Account[], path: string): boolean {
  return accounts.some(a => a.id !== path && a.id.startsWith(path + '.'));
}

// Path-typeahead for the "add account" form's Path field (and
// AccountPathPicker), scoped to whichever depth the user is currently
// typing — never a whole descendant subtree. E.g. against accounts
// "expenses.groceries.edeka" and "expenses.rent":
//   ""           -> ["expenses"]                          (empty input: every root)
//   "exp"        -> ["expenses"]                          (depth 1 only)
//   "expenses.g" -> ["expenses.groceries"]                 (depth 2 only)
//   "expenses."  -> ["expenses", "expenses.groceries", "expenses.rent"]
// The trailing-dot case additionally offers the completed parent path
// itself (`expenses`), since a trailing "." means that segment is already
// fully typed and could be exactly what the user wants to save as-is. An
// empty input behaves the same way at depth 1 — every root segment,
// falling out of the same logic below rather than a special case.
export function suggestAccountPaths({
  accounts,
  input
}: SuggestAccountPathsParams): AccountPathSuggestion[] {
  const normalized = String(input || '').toLowerCase();

  const segments = normalized.split('.');
  const depth = segments.length;
  const prefixSegments = segments.slice(0, -1);
  const prefix = prefixSegments.join('.');
  const partial = segments[depth - 1];

  const results = new Set<string>();

  if (partial === '' && prefix) {
    results.add(prefix);
  }

  for (const a of accounts) {
    const accSegments = a.id.split('.');
    if (accSegments.length < depth) continue;

    let matchesPrefix = true;
    for (let i = 0; i < prefixSegments.length; i++) {
      if (accSegments[i] !== prefixSegments[i]) {
        matchesPrefix = false;
        break;
      }
    }
    if (!matchesPrefix) continue;
    if (!accSegments[depth - 1].startsWith(partial)) continue;

    results.add(accSegments.slice(0, depth).join('.'));
  }

  return [...results].sort().map(path => ({ path, hasChildren: pathHasChildren(accounts, path) }));
}
