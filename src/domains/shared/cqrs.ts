// Shared kernel: the Command/Query/Handler shapes every Domain's UseCases
// are built from. See ARCHITECTURE_GUIDELINES.md ("Domains, Features, and
// UseCases") for the design this implements and why it looks the way it
// does for a client-only SPA (no HTTP, no controllers).
//
// Commands and Queries are plain, serializable-shaped data objects (a
// `type` discriminator + payload fields) — never functions — so a Handler
// is the only thing that knows how to execute one. `useLedgerStore`'s
// `dispatch()`/`query()` are the sole callers of these Handlers; see its
// file comment for how the registry in `src/domains/index.ts` wires
// `type` strings to the Handler that owns them.
//
// `R` is a *phantom* type parameter — it's never actually assigned to the
// `__result` field, it only exists so `dispatch<R>()`/`query<R>()` can
// infer the right return type from the Command/Query object a call site
// passes in, without every Domain's registry needing to be one big
// hand-written discriminated union.
import type { LedgerData } from '@/types/ledger';

export interface Command<R = void> {
  type: string;
  readonly __result?: R;
}

export interface Query<R> {
  type: string;
  readonly __result?: R;
}

/** What a CommandHandler returns: the next full `LedgerData` tree (per
 * rule #10 — full-replace, never a partial patch) plus whatever `Result`
 * the command produces (validation failure, the created id, or just
 * `void`). When a command is rejected, a Handler returns the *same*
 * `data` reference it was given (not a clone) — `useLedgerStore.dispatch`
 * uses that reference equality to skip persisting/re-rendering on a
 * no-op, mirroring how `deleteAccount` already avoided calling `mutate()`
 * on failure before this refactor. */
export interface CommandOutcome<R> {
  data: LedgerData;
  result: R;
}

export type CommandHandler<C extends Command<any>> = (
  data: LedgerData,
  command: C
) => C extends Command<infer R> ? CommandOutcome<R> : never;

/** QueryHandlers are synchronous and read-only — they never return a new
 * `LedgerData`, only a `QueryResult` derived from the one they're given. */
export type QueryHandler<Q extends Query<any>> = (
  data: LedgerData,
  query: Q
) => Q extends Query<infer R> ? R : never;

/** Registries a Domain's `index.ts` exports, aggregated by
 * `src/domains/index.ts` into the one command/query bus the store uses.
 * Keyed by the same string each Command/Query's factory puts in `type`. */
export type CommandHandlerRegistry = Record<string, CommandHandler<any>>;
export type QueryHandlerRegistry = Record<string, QueryHandler<any>>;
