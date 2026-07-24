import type { Command } from '@/domains/shared/cqrs';

export const KEEP_DEMO_DATA = 'settings/keepDemoData' as const;

export interface KeepDemoDataCommand extends Command<void> {
  type: typeof KEEP_DEMO_DATA;
}

export function keepDemoDataCommand(): KeepDemoDataCommand {
  return { type: KEEP_DEMO_DATA };
}
