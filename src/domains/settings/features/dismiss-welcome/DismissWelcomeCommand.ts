import type { Command } from '@/domains/shared/cqrs';

export const DISMISS_WELCOME = 'settings/dismissWelcome' as const;

export interface DismissWelcomeCommand extends Command<void> {
  type: typeof DISMISS_WELCOME;
}

export function dismissWelcomeCommand(): DismissWelcomeCommand {
  return { type: DISMISS_WELCOME };
}
