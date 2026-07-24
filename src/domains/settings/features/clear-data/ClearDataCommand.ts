import type { Command } from '@/domains/shared/cqrs';

export const CLEAR_DATA = 'settings/clearData' as const;

export interface ClearDataCommand extends Command<void> {
  type: typeof CLEAR_DATA;
}

export function clearDataCommand(): ClearDataCommand {
  return { type: CLEAR_DATA };
}
