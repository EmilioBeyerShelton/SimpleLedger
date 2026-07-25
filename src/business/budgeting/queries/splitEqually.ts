// Pure query — no repository dependency (splits whatever amount/members
// Presentation already has in hand while a user edits TransactionForm's
// split rows). Kept behind this Domain-owned function rather than
// reimplemented inline in the component, since budget-splitting is named
// explicitly as business logic by .claude/CLAUDE.md rule #3.
import type { Split } from '@/business/shared/models';

export interface SplitEquallyParams {
  amount: number;
  members: string[];
}

// Splits an amount evenly across members down to the cent, handing any
// leftover pennies to the first members so the total always matches exactly.
export function splitEqually({ amount, members }: SplitEquallyParams): Split[] {
  if (!members.length) return [];
  const cents = Math.round(Number(amount) * 100) || 0;
  const base = Math.floor(cents / members.length);
  const remainder = cents - base * members.length;
  return members.map((m, i) => ({
    member: m,
    amount: (base + (i < remainder ? 1 : 0)) / 100
  }));
}
