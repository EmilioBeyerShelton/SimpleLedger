import type { LedgerData } from '@/business/shared/models';

export function setDefaultAccount(current: LedgerData, id: string | null): LedgerData {
  return { ...current, settings: { ...current.settings, defaultAccountId: id } };
}
