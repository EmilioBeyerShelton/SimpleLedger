import type { Repository } from '@/business/shared/repository';

export interface UpdateGroupBudgetParams {
  id: number;
  /** Raw text from the budget-amount input — parsing/blank-handling is
   * this Command's job (a business rule: "blank or non-numeric means no
   * budget cap"), not Presentation's. */
  raw: string;
}

export function createUpdateGroupBudget(repo: Repository) {
  return function updateGroupBudget({ id, raw }: UpdateGroupBudgetParams): void {
    const data = repo.getData();
    const budget = raw.trim() && !Number.isNaN(Number(raw)) ? Number(raw) : null;
    repo.setData({ ...data, groups: data.groups.map(g => (g.id === id ? { ...g, budget } : g)) });
  };
}
