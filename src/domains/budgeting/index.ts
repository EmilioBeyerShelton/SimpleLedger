// Public surface of the `budgeting` Domain — see ledger/index.ts's header
// comment for the same convention applied here.
import type { CommandHandlerRegistry, QueryHandlerRegistry } from '@/domains/shared/cqrs';

import { ADD_GROUP } from './features/add-group/AddGroupCommand';
import { addGroupHandler } from './features/add-group/AddGroupHandler';
import { UPDATE_GROUP_BUDGET } from './features/update-group-budget/UpdateGroupBudgetCommand';
import { updateGroupBudgetHandler } from './features/update-group-budget/UpdateGroupBudgetHandler';
import { DELETE_GROUP } from './features/delete-group/DeleteGroupCommand';
import { deleteGroupHandler } from './features/delete-group/DeleteGroupHandler';

import { GET_BUDGETS_SUMMARY } from './features/get-budgets-summary/GetBudgetsSummaryQuery';
import { getBudgetsSummaryHandler } from './features/get-budgets-summary/GetBudgetsSummaryHandler';
import { SPLIT_EQUALLY } from './features/split-equally/SplitEquallyQuery';
import { splitEquallyHandler } from './features/split-equally/SplitEquallyHandler';

export const commandHandlers: CommandHandlerRegistry = {
  [ADD_GROUP]: addGroupHandler,
  [UPDATE_GROUP_BUDGET]: updateGroupBudgetHandler,
  [DELETE_GROUP]: deleteGroupHandler
};

export const queryHandlers: QueryHandlerRegistry = {
  [GET_BUDGETS_SUMMARY]: getBudgetsSummaryHandler,
  [SPLIT_EQUALLY]: splitEquallyHandler
};

export { addGroupCommand } from './features/add-group/AddGroupCommand';
export { updateGroupBudgetCommand } from './features/update-group-budget/UpdateGroupBudgetCommand';
export { deleteGroupCommand } from './features/delete-group/DeleteGroupCommand';
export { getBudgetsSummaryQuery } from './features/get-budgets-summary/GetBudgetsSummaryQuery';
export type { BudgetSummary } from './features/get-budgets-summary/GetBudgetsSummaryQuery';
export { splitEquallyQuery } from './features/split-equally/SplitEquallyQuery';
