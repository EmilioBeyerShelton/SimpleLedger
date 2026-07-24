import type { CommandOutcome } from '@/domains/shared/cqrs';
import type { LedgerData } from '@/types/ledger';
import type { KeepDemoDataCommand } from './KeepDemoDataCommand';

export function keepDemoDataHandler(data: LedgerData, _command: KeepDemoDataCommand): CommandOutcome<void> {
  return { data: { ...data, settings: { ...data.settings, isDemoData: false } }, result: undefined };
}
