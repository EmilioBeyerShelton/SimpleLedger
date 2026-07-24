// Business Domain Service for `ledger` — the dotted-path account-id format
// rule and its typeahead. Moved verbatim from the old lib/utils/ledger.ts.
//
// `normalizeAccountId` needs no repository access (it's a pure string
// transform of whatever the user just typed), so per
// ARCHITECTURE_GUIDELINES.md's Presentation-input-shaping note it's fine
// for a component to call it directly while composing a Command payload —
// same idea as the pattern's own "Presentation validates input and maps
// it to a Command" step. `suggestAccountPaths` *does* need the existing
// account list (repository state), so it's only reachable from
// Presentation through the suggest-account-path QueryHandler (see
// ../features/suggest-account-path).
import type { Account } from '@/types/ledger';

// Cleans up user-typed account paths: lowercase, dots stay as hierarchy
// separators, whitespace becomes underscores, anything else disallowed is
// stripped.
export function normalizeAccountId(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9._-]/g, '');
}

// Path-typeahead for the "add account" form's Path field, scoped to
// whichever depth the user is currently typing — never a whole descendant
// subtree. E.g. against accounts "expenses.groceries.edeka" and
// "expenses.rent":
//   "exp"        -> ["expenses"]                          (depth 1 only)
//   "expenses.g" -> ["expenses.groceries"]                 (depth 2 only)
//   "expenses."  -> ["expenses", "expenses.groceries", "expenses.rent"]
// The trailing-dot case additionally offers the completed parent path
// itself (`expenses`), since a trailing "." means that segment is already
// fully typed and could be exactly what the user wants to save as-is.
export function suggestAccountPaths(accounts: Account[], input: string): string[] {
  const normalized = String(input || '').toLowerCase();
  if (!normalized) return [];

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
      if (accSegments[i] !== prefixSegments[i]) { matchesPrefix = false; break; }
    }
    if (!matchesPrefix) continue;
    if (!accSegments[depth - 1].startsWith(partial)) continue;

    results.add(accSegments.slice(0, depth).join('.'));
  }

  return [...results].sort();
}
