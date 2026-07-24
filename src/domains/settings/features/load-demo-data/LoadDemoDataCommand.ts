import type { Command } from '@/domains/shared/cqrs';

export const LOAD_DEMO_DATA = 'settings/loadDemoData' as const;

export interface LoadDemoDataCommand extends Command<void> {
  type: typeof LOAD_DEMO_DATA;
}

export function loadDemoDataCommand(): LoadDemoDataCommand {
  return { type: LOAD_DEMO_DATA };
}
