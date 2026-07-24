import type { CommandOutcome } from '@/domains/shared/cqrs';
import type { LedgerData } from '@/types/ledger';
import type { DismissWelcomeCommand } from './DismissWelcomeCommand';

export function dismissWelcomeHandler(data: LedgerData, _command: DismissWelcomeCommand): CommandOutcome<void> {
  return { data: { ...data, settings: { ...data.settings, hasSeenWelcome: true } }, result: undefined };
}
