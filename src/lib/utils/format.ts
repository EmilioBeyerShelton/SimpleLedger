// Presentation-layer "view helpers" (see ARCHITECTURE_GUIDELINES.md, layer
// 1's typical contents) — pure formatting and trivial lookups over Model
// data a component already has in hand (as state or a prop), not fresh
// reads from the Business Domain. None of these encode a business rule:
// they don't decide anything, they just render an already-known value.
// Kept physically under lib/utils/ (this project's existing convention for
// framework-free pure functions) rather than under src/domains/ — moving
// them there would incorrectly suggest they're gated behind a UseCase.
//
// Contrast with src/domains/ledger/queries/accountBalance.ts or
// src/domains/budgeting/queries/splitEqually.ts, which *do* encode real
// business logic (double-entry balance math, budget splitting) and live
// in the owning Domain rather than here, even though — like these — they
// end up being plain functions Presentation calls directly.
//
// Moved here from the old lib/utils/ledger.ts, verbatim except for split.
import type { Account, Group } from '@/types/ledger';

export function todayStr(): string {
  const d = new Date();
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}

export function formatAmount(amount: number): string {
  const n = Number(amount) || 0;
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatDate(str: string): string {
  if (!str) return '';
  const d = new Date(str + 'T00:00:00');
  if (isNaN(d.getTime())) return str;
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDayLabel(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function accountName(accounts: Account[], id: string | null | undefined): string {
  const a = accounts.find(a => a.id === id);
  return a ? a.title : (id || '—');
}

export function groupName(groups: Group[], id: number | null | undefined): string {
  const g = groups.find(g => g.id === id);
  return g ? g.name : '';
}

// Which date-grouping divider (Today / Yesterday / This week / a month
// name) a transaction row falls under in TransactionsPage's list — a
// display-grouping concern, not a computed business fact, so it stays a
// view helper rather than a Domain Query.
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function dateBucket(dateStr: string, today?: Date): string {
  if (!dateStr) return '';
  const now = today || new Date();
  const d = new Date(dateStr + 'T00:00:00');
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((t.getTime() - d.getTime()) / 86400000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';

  const dow = t.getDay();
  const daysSinceMonday = (dow + 6) % 7;
  const startOfWeek = new Date(t);
  startOfWeek.setDate(t.getDate() - daysSinceMonday);

  if (d >= startOfWeek) return 'This week';

  const label = MONTH_NAMES[d.getMonth()];
  return d.getFullYear() === t.getFullYear() ? label : `${label} ${d.getFullYear()}`;
}
