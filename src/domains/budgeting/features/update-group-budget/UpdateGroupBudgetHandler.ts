import type { CommandOutcome } from '@/domains/shared/cqrs';
import type { LedgerData } from '@/types/ledger';
import type { UpdateGroupBudgetCommand } from './UpdateGroupBudgetCommand';

export function updateGroupBudgetHandler(data: LedgerData, command: UpdateGroupBudgetCommand): CommandOutcome<void> {
  const budget = command.raw.trim() && !Number.isNaN(Number(command.raw)) ? Number(command.raw) : null;
  return {
    data: { ...data, groups: data.groups.map(g => (g.id === command.id ? { ...g, budget } : g)) },
    result: undefined
  };
}
