import type { Command } from '@/domains/shared/cqrs';

export const UPDATE_GROUP_BUDGET = 'budgeting/updateGroupBudget' as const;

export interface UpdateGroupBudgetCommand extends Command<void> {
  type: typeof UPDATE_GROUP_BUDGET;
  id: number;
  /** Raw text from the budget-amount input — parsing/blank-handling is the
   * Handler's job (a business rule: "blank or non-numeric means no
   * budget cap"), not Presentation's. */
  raw: string;
}

export function updateGroupBudgetCommand(id: number, raw: string): UpdateGroupBudgetCommand {
  return { type: UPDATE_GROUP_BUDGET, id, raw };
}
