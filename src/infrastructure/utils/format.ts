// Presentation-facing "view helpers" (see ARCHITECTURE_GUIDELINES.md,
// Infrastructure's typical contents) — pure formatting and trivial lookups
// over data a caller already has in hand (as state or a prop), not fresh
// reads from the Business Domain. None of these encode a business rule:
// they don't decide anything, they just render an already-known value.
// Kept under infrastructure/utils/ (framework-free, agnostic, reusable
// code) rather than under business/ — moving them there would incorrectly
// suggest they're gated behind a Command/Query.
//
// Infrastructure may never import a Business Domain type (dependencies
// point strictly downward — see .claude/CLAUDE.md and
// ARCHITECTURE_GUIDELINES.md), so `accountName`/`groupName` below take a
// minimal structural shape instead of importing business/shared/models.ts's
// `Account`/`Group` — any object with the right `id`/`title` (or
// `id`/`name`) fields works, including business's real Account/Group,
// without this module needing to know that type exists.
//
// Contrast with business/ledger/queries/accountBalance.ts or
// business/budgeting/queries/splitEqually.ts, which *do* encode real
// business logic (double-entry balance math, budget splitting) and live
// in the owning Domain rather than here, even though — like these — they
// end up being plain functions Presentation calls directly.
interface NamedById {
  id: string;
  title: string;
}

interface NamedGroup {
  id: number;
  name: string;
}

export function todayStr(): string {
  const d = new Date();
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}

export function formatAmount(amount: number, currency?: string): string {
  const n = Number(amount) || 0;
  const formatted = n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  return currency ? `${formatted} ${currency}` : formatted;
}

export function formatDate(str: string): string {
  if (!str) return '';
  const d = new Date(str + 'T00:00:00');
  if (isNaN(d.getTime())) return str;
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

export function accountName(accounts: NamedById[], id: string | null | undefined): string {
  const a = accounts.find(a => a.id === id);
  return a ? a.title : id || '—';
}

export function groupName(groups: NamedGroup[], id: number | null | undefined): string {
  const g = groups.find(g => g.id === id);
  return g ? g.name : '';
}

// Which day-group label a transaction date falls under in
// TransactionsPage's list — TransactionsPage groups strictly by calendar
// day, so this is always either "Today"/"Yesterday" or the plain
// formatted date, never a multi-day bucket.
export function dayGroupLabel(dateStr: string, today?: Date): string {
  if (!dateStr) return '';
  const now = today || new Date();
  const d = new Date(dateStr + 'T00:00:00');
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((t.getTime() - d.getTime()) / 86400000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';

  return formatDate(dateStr);
}
