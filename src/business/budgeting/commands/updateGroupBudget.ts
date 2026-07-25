import type { LedgerData } from '@/business/shared/models';

export interface UpdateGroupBudgetParams {
  id: number;
  /** Raw text from the budget-amount input — parsing/blank-handling is
   * this Command's job (a business rule: "blank or non-numeric means no
   * budget cap"), not Presentation's. */
  raw: string;
}

export function updateGroupBudget(
  current: LedgerData,
  { id, raw }: UpdateGroupBudgetParams
): LedgerData {
  const budget = raw.trim() && !Number.isNaN(Number(raw)) ? Number(raw) : null;
  return { ...current, groups: current.groups.map(g => (g.id === id ? { ...g, budget } : g)) };
}
