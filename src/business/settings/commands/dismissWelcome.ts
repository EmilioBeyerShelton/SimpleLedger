import type { LedgerData } from '@/business/shared/models';

export function dismissWelcome(current: LedgerData): LedgerData {
  return { ...current, settings: { ...current.settings, hasSeenWelcome: true } };
}
