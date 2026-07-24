// Public surface of the `settings` Domain — no Queries; every Feature here
// is a small state transform, most with no payload at all.
import type { CommandHandlerRegistry, QueryHandlerRegistry } from '@/domains/shared/cqrs';

import { SET_DEFAULT_ACCOUNT } from './features/set-default-account/SetDefaultAccountCommand';
import { setDefaultAccountHandler } from './features/set-default-account/SetDefaultAccountHandler';
import { LOAD_DEMO_DATA } from './features/load-demo-data/LoadDemoDataCommand';
import { loadDemoDataHandler } from './features/load-demo-data/LoadDemoDataHandler';
import { CLEAR_DATA } from './features/clear-data/ClearDataCommand';
import { clearDataHandler } from './features/clear-data/ClearDataHandler';
import { DISMISS_WELCOME } from './features/dismiss-welcome/DismissWelcomeCommand';
import { dismissWelcomeHandler } from './features/dismiss-welcome/DismissWelcomeHandler';
import { KEEP_DEMO_DATA } from './features/keep-demo-data/KeepDemoDataCommand';
import { keepDemoDataHandler } from './features/keep-demo-data/KeepDemoDataHandler';

export const commandHandlers: CommandHandlerRegistry = {
  [SET_DEFAULT_ACCOUNT]: setDefaultAccountHandler,
  [LOAD_DEMO_DATA]: loadDemoDataHandler,
  [CLEAR_DATA]: clearDataHandler,
  [DISMISS_WELCOME]: dismissWelcomeHandler,
  [KEEP_DEMO_DATA]: keepDemoDataHandler
};

export const queryHandlers: QueryHandlerRegistry = {};

export { setDefaultAccountCommand } from './features/set-default-account/SetDefaultAccountCommand';
export { loadDemoDataCommand } from './features/load-demo-data/LoadDemoDataCommand';
export { clearDataCommand } from './features/clear-data/ClearDataCommand';
export { dismissWelcomeCommand } from './features/dismiss-welcome/DismissWelcomeCommand';
export { keepDemoDataCommand } from './features/keep-demo-data/KeepDemoDataCommand';
