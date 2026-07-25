# SimpleLedger — Architecture Guidelines

This document adapts the **Domain-Oriented Layered Architecture** pattern
(four strict layers; business logic split into Domains → Features →
UseCases; a Command/Query split for how those UseCases are invoked) to
`portToReact/`. `src/domains/` is the current, real structure this
describes, not an aspiration. `ARCHITECTURE.md` remains the accurate
description of the codebase's other details (platform/persistence
specifics, UI, routing) that this refactor didn't change — read it
alongside this file.

The source pattern was distilled from a backend service (controllers,
HTTP, multiple bounded business areas, CQRS-style Command/Query *object*
handlers dispatched through a bus). SimpleLedger is a client-only SPA with
one dataset, one process, and no network boundary — the "Adaptation
notes" section below is explicit about what carries over unchanged, what's
reinterpreted, and what's dropped. The biggest simplification: UseCases
here are just **plain functions**, not Command/Query objects routed
through a registry — see "Commands, Queries, and dependency injection"
below for why that's a better fit for this app than the object-plus-bus
shape the source pattern uses.

## The four layers

Dependencies point strictly downward. A layer may only depend on the
layer(s) below it — never sideways into an unrelated Domain, never
upward back into Presentation.

```
Presentation        src/pages/, src/components/ (excl. ui/), src/routes.tsx, src/App.tsx
      ↓
Business Domain      src/domains/<domain>/
      ↓
Data Domain          src/lib/db/
      ↓
Infrastructure        src/lib/persistence/, src/lib/utils/ (non-business), src/components/ui/
```

### 1. Presentation

The only layer allowed to know about the UI framework, routing, and
"transport" in the client sense (DOM events, form state, route params).

- Pages (`src/pages/*`) and components (`src/components/*`, excluding
  `ui/`) live here.
- A page/component's job: render state, collect user input, and call a
  Business Domain function to read or change something — a **Command**
  function (via the store, see below) to mutate, a **Query** function
  (imported directly from `@/domains/<domain>`) to read. It never
  computes a balance, splits a budget, or decides what's valid — it calls
  into a Domain for that and renders what comes back.
- Request/response(-shaped) view models, input validation *at the form
  level* (required fields, input masks), and error-to-UI-message mapping
  belong here. Business-rule validation (e.g. "an account being deleted
  still has transactions") belongs in the Business Domain, not here.
- `src/store/useLedgerStore.ts` sits at the boundary between Presentation
  and Business Domain: it holds `LedgerData` in memory, and exposes every
  Domain's Commands as plain store methods (`useLedgerStore(s =>
  s.addTransaction)`), but it does not itself contain business logic —
  see "Commands, Queries, and dependency injection" below.

### 2. Business Domain

The only way into this layer is a **Command or Query function**.
Everything under `src/domains/` lives here. No React, no DOM, no SQL —
pure TypeScript that's unit-testable without rendering anything.

Typical contents per Domain: Commands, Queries, Rules, Domain Models,
domain-specific validators and exceptions.

### 3. Data Domain

`src/lib/db/` — unchanged by this refactor. Deliberately "dumb": no
business logic, only data shape and access.

- `drizzleSchema.ts` — the entities' storage shape, as a Drizzle
  `sqliteTable` schema (DDL is generated from this via `drizzle-kit`, not
  hand-written — see `./drizzle/`).
- `mapping.ts` — `LedgerData` ⇄ Drizzle row transforms.
- `drizzleExecutor.ts` — turns any `SqlExecutor` into a real `drizzle-orm`
  query-builder instance.
- `diff.ts` — generic previous-vs-next row diffing, used for incremental
  writes.
- `ledgerRepository.ts` — `readLedgerData()` / `writeLedgerData()` against
  a `SqlExecutor`, via Drizzle's query builder. This is the **generic**
  repository the source pattern describes — it deals in the whole
  persisted tree, not per-Domain queries (see the adaptation note on
  repositories below).
- `migrations/` — `runMigrations()` (platform-agnostic) plus one loader
  per platform family (Vite-bundled for web/iOS, filesystem-based for
  Electron).
- `types.ts` — the `SqlExecutor` contract.
- `fixtures/demoData.ts` — the sample dataset "Load demo data" installs;
  a data fixture per the source pattern's own typical-contents list, not
  business logic.

Existing project rule (`.claude/CLAUDE.md` #8, #9, #10) still applies in
spirit, updated for Drizzle: no hand-written SQL outside this folder;
schema changes go through `drizzle-kit generate`, never a hand-edited
migration; `electron/main.cjs` shares this folder's logic via a build
step (`electron/generated/db.cjs`) rather than a hand-duplicated copy now;
writes are incremental when a `previous` `LedgerData` is available, full-
replace otherwise.

### 4. Infrastructure

Code with no business logic, reusable regardless of what the app is
about.

- `src/lib/persistence/*` — the `PersistenceAdapter` implementations
  (`web.ts`, `capacitor.ts`, `electron.ts`), `normalize.ts`,
  `index.ts`'s platform detection.
- `src/lib/utils/format.ts` — formatting + trivial name-lookup view
  helpers (`formatAmount`, `accountName`, `dateBucket`, ...).
- `src/lib/utils/image.ts` — photo downscale/recompress. Framework glue
  (canvas/DOM), not a business rule.
- `src/lib/utils.ts` — the `cn()` classname helper.
- `src/components/ui/*` — vendored shadcn/ui primitives.

## Domains, Features, and Commands/Queries

`src/domains/` is organized **Domain → Feature**, where each Feature is
one file — no extra nesting, no split between a "Command object" file and
a "Handler" file. A Domain's public surface (`index.ts`) exposes its
Commands (wrapped in a factory, see below) and re-exports its Queries
(plain functions) directly.

Current Domain split:

- **`ledger`** — accounts, transactions, and the double-entry balance
  rules that connect them. Owns the core "money moved from A to B" model.
- **`budgeting`** — groups, group transactions, and split logic.
- **`reporting`** — read-only aggregation for the Report tab (sankey/pie
  data prep). Query-only — no Commands.
- **`settings`** — app settings, first-run/demo-data onboarding.

Each Domain folder:

```
src/domains/ledger/
  models.ts                Business Domain models (Account, Transaction) —
                            re-exported from src/types/ledger.ts, see below
  rules/
    accountInUseRule.ts     e.g. "can't delete an account with transactions"
    accountIdUniqueRule.ts
  commands/                 mutations — each needs the Repository injected
    addTransaction.ts        (see "Commands, Queries, and DI" below)
    updateTransaction.ts
    deleteTransaction.ts
    saveAccount.ts
    deleteAccount.ts
  queries/                   pure reads — no injection, called directly
    accountBalance.ts
    accountPath.ts
    classifyAccount.ts
  index.ts                   createLedgerCommands(repo) factory +
                              re-exported Query functions
```

## Commands, Queries, and dependency injection

This is the one place this app's implementation deliberately departs from
the source pattern's mechanics, not just its vocabulary. The source
pattern models a Command/Query as a **data object** (`{ type: '...',
...fields }`) dispatched through a bus that looks up the matching Handler
by that `type` string. That indirection earns its keep in a system with
real transport (HTTP, a queue) between the caller and the handler — it's
what lets a Command survive a network hop, get logged, retried, etc. None
of that applies here: a "Command" is a same-process, synchronous function
call. Routing it through a `type`-keyed registry added a layer of
generic/`any`-typed indirection with no corresponding benefit, so it was
removed in favor of the same shape any TypeScript codebase already reaches
for:

- **A Feature is a function.** One parameter — usually a small object
  whose shape is defined in the *same file*, right above the function —
  and (for a Command) a return value describing what happened (`void`, or
  a `{ ok, error }`-shaped Result for anything that can fail). See any
  file under `commands/` or `queries/` for the shape.
- **Queries have no dependencies**, because everything they need (the
  relevant slice of `LedgerData` — `accounts`, `transactions`, ...) is
  data Presentation already holds (it's on `useLedgerStore`'s `data`
  field every page selects). So a Query is just a plain exported
  function, imported directly from `@/domains/<domain>` and called with
  that data as an explicit argument — e.g. `getAccountBalance({
  accountId, transactions: data.transactions })` in `AccountsPage.tsx`.
  No store involvement at all.
- **Commands have exactly one real dependency: persistence.** A Command
  needs to read the *current* `LedgerData` and write back the *next* one
  through the store's `mutate()` — that's a dependency Presentation
  can't supply itself (only the store can), so it's the one place this
  app uses **dependency injection through a factory**: each
  `commands/<name>.ts` file exports `createX(repo: Repository)`, where
  `Repository` (`src/domains/shared/repository.ts`) is just `{
  getData(): LedgerData; setData(next: LedgerData): void }`. Calling the
  factory returns the actual function Presentation calls — the "DI" is
  the factory closing over `repo` so the returned function's signature is
  just its real parameter, nothing environment-specific leaking in.
- **The store wires it up once.** `useLedgerStore.ts` builds one `repo`
  object (`getData` reads its own `data` field; `setData` calls its own
  `mutate()`), calls each Domain's `createXCommands(repo)` factory
  exactly once inside `create()`, and spreads the result into its own
  state — so `addTransaction`, `saveAccount`, `addGroup`, etc. end up as
  ordinary store methods. A page calls `useLedgerStore(s =>
  s.addTransaction)` and then `addTransaction(payload)`, no different
  from any other Zustand action.

Net effect: Presentation never imports a Command's factory or touches
`Repository` — only the store does, once. Presentation just calls
functions with a plain parameter and (for Commands) gets a plain result
back.

## Adaptation notes: where this app diverges from the source pattern

The source pattern assumes a backend service. A few places need explicit
translation:

1. **No controllers / HTTP, no Command/Query bus.** Presentation's
   "transport" is DOM events and React state, not HTTP requests, and a
   Command/Query here is a function call, not a message — see "Commands,
   Queries, and dependency injection" above for the full reasoning.
   `useLedgerStore` plays the role a controller action plays in the
   source pattern (receive intent from the UI, call the right Domain
   function) without needing a dispatch/lookup mechanism to do it.

2. **No standing repository object per Domain.** Because `LedgerData` is
   always fully loaded in memory (rule #10, full-replace writes) and
   never queried incrementally, there's no need for each Domain to define
   its own repository interface/implementation pair the way the source
   pattern's Business Domain layer does — there's exactly one shared
   `Repository` shape (`src/domains/shared/repository.ts`), used only to
   inject persistence into Commands (see above). Queries don't need it at
   all. Don't build per-Domain SQL queries — that would violate rule #8
   in `.claude/CLAUDE.md` and duplicate what `ledgerRepository.ts`
   already does for the whole tree.

3. **Cross-Domain communication favors the implicit route by default.**
   The pattern offers "direct via UseCases" or "implicit via Data Domain
   entities" as an explicit per-case tradeoff. In this app, because every
   write commits the *entire* `LedgerData` tree atomically in one
   transaction, cross-Domain consistency is already guaranteed by the
   persistence layer — there's no partial-write risk to guard against by
   forcing explicit cross-Domain function calls. Default to a Domain
   reading another Domain's Models directly (e.g. `budgeting` reading
   `ledger` Accounts) unless the interaction involves a real decision/
   side effect that belongs to the other Domain — in which case the
   initiating Domain's Command imports the other Domain's Command
   function directly and calls it inline (both are plain functions over
   the same in-memory `LedgerData`; the outer `mutate()` call still
   persists once, at the end). Not yet exercised in this codebase — no
   Feature so far needs it.

4. **No network topology.** The source pattern's Public/Protected/Private
   zone and gateway/core-split sections describe multi-service network
   exposure. SimpleLedger has no server component in the runtime sense —
   this section of the source pattern doesn't apply and is intentionally
   omitted here. (If a future feature adds a real backend — e.g. optional
   cloud sync — revisit this doc, not before.)

## Presentation-direct exception: pure input-shaping helpers

A Query that needs **no data at all** beyond values a component already
has from user input — `normalizeAccountId(rawText)` is the example — is
just a stateless string transform; it lives in
`src/domains/ledger/queries/accountPath.ts` alongside `suggestAccountPaths`
(which *does* need the account list, but that's a prop the caller already
holds, not a store read) and is called directly while Presentation shapes
a Command payload. This mirrors the source pattern's own "Presentation
validates input and maps it to a Command" step. Business-meaningful
computations (balance math, budget splitting, the to-account classifier,
report aggregation) always live behind a named Query function in the
owning Domain rather than being reimplemented in a component, even though
mechanically both cases are "just call a function" — the distinction that
matters is *ownership of the logic*, not the call syntax. Trivial
formatting/lookups that don't encode any rule at all (`formatAmount`,
`accountName`, `dateBucket`, ...) are a third, simpler category —
Presentation "view helpers" per the source pattern's own typical-contents
list — and live in `src/lib/utils/format.ts`.

## History

The project-wide refactor into `src/domains/` originally used a literal
CQRS Command/Query-object-plus-bus mechanism (mirroring the source
pattern's mechanics, not just its structure). That was simplified to the
plain-functions-plus-DI-factory shape described above shortly after —
same Domain/Feature boundaries and the same layering rules, just without
the `type`-string registry indirection, which added complexity with no
benefit in a same-process SPA. If you find old references to
"CommandHandler", "QueryHandler", `dispatch()`, or `useLedgerStore`'s
`query()` method anywhere (comments, old branches), they describe that
earlier, since-replaced mechanism.
