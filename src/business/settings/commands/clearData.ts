// Resets to defaults, but a reset shouldn't resurface the first-visit
// welcome prompt for a user who's already seen it.
import type { LedgerData } from '@/business/shared/models';
import { defaultData as defaultPersistedData } from '@/data';
import { toBusinessLedgerData } from '@/business/shared/mappers';

export function clearData(current: LedgerData): LedgerData {
  const next = toBusinessLedgerData(defaultPersistedData());
  return {
    ...next,
    settings: { ...next.settings, hasSeenWelcome: current.settings.hasSeenWelcome ?? false }
  };
}
