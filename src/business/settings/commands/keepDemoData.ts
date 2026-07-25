import type { LedgerData } from '@/business/shared/models';

export function keepDemoData(current: LedgerData): LedgerData {
  return { ...current, settings: { ...current.settings, isDemoData: false } };
}
