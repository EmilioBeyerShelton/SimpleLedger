// Public surface of the `budgeting` Domain — see ledger/index.ts's header
// comment for the same convention applied here.
import type { Repository } from '@/business/shared/repository';
import { createAddGroup } from './commands/addGroup';
import { createUpdateGroupBudget } from './commands/updateGroupBudget';
import { createDeleteGroup } from './commands/deleteGroup';

export function createBudgetingCommands(repo: Repository) {
  return {
    addGroup: createAddGroup(repo),
    updateGroupBudget: createUpdateGroupBudget(repo),
    deleteGroup: createDeleteGroup(repo)
  };
}

export type { AddGroupParams } from './commands/addGroup';
export type { UpdateGroupBudgetParams } from './commands/updateGroupBudget';

export { splitEqually } from './queries/splitEqually';
export type { SplitEquallyParams } from './queries/splitEqually';
export { getBudgetsSummary } from './queries/budgetsSummary';
export type { GetBudgetsSummaryParams, BudgetSummary } from './queries/budgetsSummary';
