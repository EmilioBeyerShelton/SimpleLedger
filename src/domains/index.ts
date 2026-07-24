// The one command/query bus every Domain feeds into — this is what
// `useLedgerStore`'s `dispatch()`/`query()` actually calls (see that
// file's comment). Aggregating each Domain's own registry here, rather
// than having the store import every Domain directly, keeps the store
// from needing to know how many Domains exist or what's inside any of
// them — it only needs "give me the handler for this `type` string."
import type { CommandHandlerRegistry, QueryHandlerRegistry } from './shared/cqrs';
import * as ledger from './ledger';
import * as budgeting from './budgeting';
import * as reporting from './reporting';
import * as settings from './settings';

export const commandHandlers: CommandHandlerRegistry = {
  ...ledger.commandHandlers,
  ...budgeting.commandHandlers,
  ...reporting.commandHandlers,
  ...settings.commandHandlers
};

export const queryHandlers: QueryHandlerRegistry = {
  ...ledger.queryHandlers,
  ...budgeting.queryHandlers,
  ...reporting.queryHandlers,
  ...settings.queryHandlers
};
