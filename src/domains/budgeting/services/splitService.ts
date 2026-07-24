// Business Domain Services for `budgeting` — budget splitting and summary
// math named explicitly as business logic by .claude/CLAUDE.md rule #3,
// moved here verbatim from the old lib/utils/ledger.ts. Only reachable
// from Presentation through this Domain's QueryHandlers (see
// ../features/split-equally and ../features/get-budgets-summary) — never
// imported directly by a page or component.
import type { Group, GroupTransaction, Transaction } from '@/types/ledger';

// Splits an amount evenly across members down to the cent, handing any
// leftover pennies to the first members so the total always matches exactly.
export function splitEqually(amount: number, members: string[]): { member: string; amount: number }[] {
  if (!members.length) return [];
  const cents = Math.round(Number(amount) * 100) || 0;
  const base = Math.floor(cents / members.length);
  const remainder = cents - base * members.length;
  return members.map((m, i) => ({
    member: m,
    amount: (base + (i < remainder ? 1 : 0)) / 100
  }));
}

// Per-member totals of what they've been assigned across every expense
// linked to a group (via the groupTransactions join table).
export function groupMemberTotals(group: Group, groupTransactions: GroupTransaction[]): Record<string, number> {
  const totals: Record<string, number> = {};
  group.members.forEach(m => { totals[m] = 0; });
  groupTransactions
    .filter(gt => gt.groupId === group.id && Array.isArray(gt.splits))
    .forEach(gt => {
      gt.splits.forEach(s => {
        totals[s.member] = (totals[s.member] || 0) + s.amount;
      });
    });
  return totals;
}

// Overall amount spent under a group/budget.
export function groupSpent(groupId: number, groupTransactions: GroupTransaction[], transactions: Transaction[]): number {
  const txIds = new Set(
    groupTransactions.filter(gt => gt.groupId === groupId).map(gt => gt.transactionId)
  );
  if (!txIds.size) return 0;
  return transactions
    .filter(t => txIds.has(t.id))
    .reduce((s, t) => s + t.amount, 0);
}

// All transactions linked to a group, newest first.
export function groupTransactionList(groupId: number, groupTransactions: GroupTransaction[], transactions: Transaction[]): Transaction[] {
  const txIds = new Set(
    groupTransactions.filter(gt => gt.groupId === groupId).map(gt => gt.transactionId)
  );
  return transactions
    .filter(t => txIds.has(t.id))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}
