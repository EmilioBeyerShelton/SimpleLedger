import type { LedgerData } from '@/business/shared/models';

export function setBaseAssetAccount(current: LedgerData, id: string | null): LedgerData {
  return { ...current, settings: { ...current.settings, baseAssetAccountId: id } };
}
