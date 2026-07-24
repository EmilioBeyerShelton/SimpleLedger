// Resets to defaults, but a reset shouldn't resurface the first-visit
// welcome prompt for a user who's already seen it — logic moved verbatim
// from useLedgerStore's old `clearData` method.
import type { CommandOutcome } from '@/domains/shared/cqrs';
import type { LedgerData } from '@/types/ledger';
import { defaultData } from '@/lib/persistence/normalize';
import type { ClearDataCommand } from './ClearDataCommand';

export function clearDataHandler(data: LedgerData, _command: ClearDataCommand): CommandOutcome<void> {
  const next = defaultData();
  return {
    data: { ...next, settings: { ...next.settings, hasSeenWelcome: data.settings.hasSeenWelcome ?? false } },
    result: undefined
  };
}
