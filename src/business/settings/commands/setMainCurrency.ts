import type { LedgerData } from '@/business/shared/models';

export function setMainCurrency(current: LedgerData, currency: string): LedgerData {
  return { ...current, settings: { ...current.settings, mainCurrency: currency } };
}
