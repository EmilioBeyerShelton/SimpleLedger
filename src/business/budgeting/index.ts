// Public surface of the `budgeting` Domain — see ledger/index.ts's header
// comment for the same convention applied here (plain functions, no DI).
export { addGroup } from './commands/addGroup';
export type { AddGroupParams } from './commands/addGroup';
export { updateGroupBudget } from './commands/updateGroupBudget';
export type { UpdateGroupBudgetParams } from './commands/updateGroupBudget';
export { deleteGroup } from './commands/deleteGroup';

export { splitEqually } from './queries/splitEqually';
export type { SplitEquallyParams } from './queries/splitEqually';
export { getBudgetsSummary } from './queries/budgetsSummary';
export type { GetBudgetsSummaryParams, BudgetSummary } from './queries/budgetsSummary';
