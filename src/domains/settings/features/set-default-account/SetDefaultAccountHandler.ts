import type { CommandOutcome } from '@/domains/shared/cqrs';
import type { LedgerData } from '@/types/ledger';
import type { SetDefaultAccountCommand } from './SetDefaultAccountCommand';

export function setDefaultAccountHandler(data: LedgerData, command: SetDefaultAccountCommand): CommandOutcome<void> {
  return { data: { ...data, settings: { ...data.settings, defaultAccountId: command.id } }, result: undefined };
}
