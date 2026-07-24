# SimpleLedger — Architecture Guidelines

This document adapts the **Domain-Oriented Layered Architecture** pattern
(four strict layers; business logic split into Domains → Features →
UseCases; CQRS-style Command/Query handlers) to `portToReact/`. The
project-wide refactor this document originally proposed has been carried
out — `src/domains/` (below) is the current, real structure, not an
aspiration. `ARCHITECTURE.md` remains the accurate description of the
codebase's other details (platform/persistence specifics, UI, routing)
that this refactor didn't change — read it alongside this file.

The source pattern was distilled from a backend service (controllers,
HTTP, multiple bounded business areas). SimpleLedger is a client-only SPA
with one dataset and no network boundary, so section 5 below is explicit
about what carries over unchanged, what's reinterpreted, and what's
dropped.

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
- A page/component's job: render state, collect user input, translate
  that input into a **Command** or **Query**, and dispatch it into the
  Business Domain (see UseCases below). It never computes a balance,
  splits a budget, or decides what's valid — it calls into a Domain for
  that and renders the `Result`/`QueryResult` it gets back.
- Request/response(-shaped) view models, input validation *at the form
  level* (required fields, input masks), and error-to-UI-message mapping
  belong here. Business-rule validation (e.g. "an account being deleted
  still has transactions") belongs in the Business Domain, not here.
- `src/store/useLedgerStore.ts` sits at the boundary between Presentation
  and Business Domain: it's the dispatch mechanism (`dispatch(command)` /
  `query(...)`) and the place React subscribes to state, but it does not
  itself contain business logic post-refactor (see "What changes in the
  store" below).

### 2. Business Domain

The only port into this layer is a **UseCase**. Everything under
`src/domains/` lives here. No React, no DOM, no SQL — pure TypeScript
that's unit-testable without rendering anything.

Typical contents per Domain: UseCases (CommandHandlers/QueryHandlers),
Services, Rules, Domain Models, Domain Repository *interfaces*,
domain-specific validators and exceptions.

### 3. Data Domain

`src/lib/db/` — unchanged by this refactor. Deliberately "dumb": no
business logic, only data shape and access.

- `schema.ts` — SQLite DDL (entities' storage shape).
- `mapping.ts` — `LedgerData` ⇄ flat SQL row transforms.
- `ledgerRepository.ts` — `createSchema()` / `readLedgerData()` /
  `writeLedgerData()` against a `SqlExecutor`. This is the **generic**
  repository the pattern describes — it deals in the whole persisted
  tree, not per-Domain queries (see the adaptation note on repositories
  below).
- `types.ts` — the `SqlExecutor` contract.

Existing project rule (`.claude/CLAUDE.md` #8, #9, #10) still applies
unchanged: no raw SQL outside this folder + the adapters + `main.cjs`;
`main.cjs`'s copy stays hand-synced; writes stay full-replace.

### 4. Infrastructure

Code with no business logic, reusable regardless of what the app is
about.

- `src/lib/persistence/*` — the `PersistenceAdapter` implementations
  (`web.ts`, `capacitor.ts`, `electron.ts`), `normalize.ts`,
  `index.ts`'s platform detection. These are adapters in the hexagonal
  sense: Business Domain repository interfaces are ultimately backed by
  a `PersistenceAdapter`, the same way the pattern's Infrastructure layer
  backs Business Domain repository interfaces with real database/cache
  clients.
- `src/lib/utils/image.ts` — photo downscale/recompress. Framework glue
  (canvas/DOM), not a business rule.
- `src/lib/utils.ts` — the `cn()` classname helper.
- `src/components/ui/*` — vendored shadcn/ui primitives.

## Domains, Features, and UseCases

`src/domains/` is organized **Domain → Feature → UseCase**, same tree
shape as the source pattern.

Proposed initial Domain split for this app (open for adjustment once the
refactor starts and edge cases show up):

- **`ledger`** — accounts, transactions, and the double-entry balance
  rules that connect them. Owns the core "money moved from A to B" model.
- **`budgeting`** — groups, group transactions, and split logic. Depends
  on `ledger` (a group transaction ultimately produces ledger
  transactions).
- **`reporting`** — read-only aggregation for the Report tab (sankey/pie
  data prep, date bucketing). Query-only; no CommandHandlers expected.
- **`settings`** — app settings, first-run/demo-data onboarding.

Each Domain folder:

```
src/domains/ledger/
  models.ts              Business Domain models (Account, Transaction) —
                          mapped from Data Domain entities, not the raw row shape
  repository.ts           LedgerRepository interface (port)
  services/
    balanceService.ts     shared logic, e.g. running balance computation
  rules/
    accountDeletionRule.ts  e.g. "can't delete an account with transactions"
  features/
    add-transaction/
      AddTransactionCommand.ts
      AddTransactionHandler.ts
    account-balance/
      GetAccountBalanceQuery.ts
      GetAccountBalanceHandler.ts
      GetAccountBalanceResult.ts
    ...
```

A **UseCase** is the atomic, sole entry point into a Domain from
Presentation:

- **CommandHandler** — takes a `Command` (intent to change state, e.g.
  `AddTransactionCommand { fromAccountId, toAccountId, amount, date,
  photo? }`), applies validation/Rules/Services, and returns a `Result`
  (success + the updated Model, or a typed failure).
- **QueryHandler** — takes a `Query` (e.g. `GetAccountBalanceQuery {
  accountId, asOf }`), reads via the Domain's Repository, and returns a
  `QueryResult`, optionally assembled by a dedicated Builder for
  anything more complex than a direct pass-through (report aggregations
  are the likely home for Builders in this app).

Services and Rules under a Domain are shared by multiple UseCases in that
Domain but are never called directly by Presentation — only a
CommandHandler/QueryHandler is.

## Adaptation notes: where this app diverges from the source pattern

The source pattern assumes a backend service. Four places need explicit
translation:

1. **No controllers / HTTP.** Presentation's "transport" is DOM events
   and React state, not HTTP requests. `useLedgerStore`'s `dispatch()`
   plays the role a controller action plays in the source pattern:
   receive intent from the UI, construct the Command/Query, hand it to
   the matching Handler.

2. **Domain repositories don't do their own I/O.** Because `LedgerData`
   is always fully loaded in memory (rule #10, full-replace writes) and
   never queried incrementally, a Domain's `repository.ts` interface is
   implemented as an accessor/mutator over the **in-memory tree already
   held by the store**, not a thing that issues its own SQL. Reads are
   synchronous slices of state; writes update the in-memory tree and
   hand it back to the store, which is what actually calls
   `writeLedgerData()`/the `PersistenceAdapter` (unchanged, per Data
   Domain rules #8/#10 above). Don't build per-Domain SQL queries — that
   would violate rule #8 and duplicate what `ledgerRepository.ts` already
   does for the whole tree.

3. **Cross-Domain communication favors the implicit route by default.**
   The pattern offers "direct via UseCases" or "implicit via Data Domain
   entities" as an explicit per-case tradeoff. In this app, because every
   write commits the *entire* `LedgerData` tree atomically in one
   transaction, cross-Domain consistency is already guaranteed by the
   persistence layer — there's no partial-write risk to guard against by
   forcing explicit UseCase-to-UseCase calls. Default to a Domain reading
   another Domain's Models directly (e.g. `budgeting` reading `ledger`
   Accounts) unless the interaction involves a real decision/side effect
   that belongs to the other Domain (e.g. `budgeting`'s "settle a group
   transaction" UseCase constructing and invoking `ledger`'s
   `AddTransactionHandler` directly, because that's `ledger`'s rule to
   enforce, not data to merely read).

4. **No network topology.** The source pattern's Public/Protected/Private
   zone and gateway/core-split sections describe multi-service network
   exposure. SimpleLedger has no server component in the runtime sense —
   this section of the source pattern doesn't apply and is intentionally
   omitted here. (If a future feature adds a real backend — e.g. optional
   cloud sync — revisit this doc, not before.)

## What changes in the store

`src/store/useLedgerStore.ts` keeps its current responsibilities around
*holding* state, boot sequencing, and talking to the `PersistenceAdapter`
— rule #1 in `.claude/CLAUDE.md` (never bypass `PersistenceAdapter`
outside `src/lib/persistence/`) is unaffected by this refactor.

What moves out of it: the per-action business logic currently inlined in
`mutate()` calls (and in `src/lib/utils/ledger.ts`) relocates into the
matching Domain's CommandHandler/Service/Rule. Post-refactor, the store's
job per action becomes:

1. Receive a `Command`/`Query` via `dispatch()`/`query()`.
2. Route it to the matching Domain's Handler, passing the current
   in-memory `LedgerData` (or the relevant slice) as the Handler's
   repository backing.
3. Take the Handler's returned next-state, `set()` it.
4. Fire `persistLocal()`/`writeLinkedFile()` exactly as it does today.

`src/lib/utils/ledger.ts` is expected to be split apart during the
refactor — formatting helpers that aren't business rules can stay as
Infrastructure-ish shared utils; balance math, budget splitting, and date
bucketing move into the owning Domain's `services/`.

## What the refactor actually did

The migration ran as one pass across all four Domains rather than the
staged rollout originally sketched here, since the codebase was small
enough (a few dozen files) that keeping two parallel paths alive would
have cost more than it saved. For a larger future change to this
structure, still prefer landing one Domain at a time behind
`npm run build`, per the "Adding a feature" workflow in `.claude/CLAUDE.md`.

Where business logic used to live directly in `lib/utils/ledger.ts`,
`lib/utils/classifyAccount.ts`, `lib/utils/demoData.ts`, and inline in
`useLedgerStore.ts`'s mutation methods, it now lives in the matching
Domain's `services/`/`rules/` plus a `features/<name>/{Command|Query,
Handler}.ts` pair — those three `lib/utils/` files no longer exist.
`lib/utils/format.ts` is what's left of `lib/utils/ledger.ts`: the
formatting/lookup functions that are Presentation-layer view helpers, not
business logic (see below).

### The three open questions this document originally left unresolved

- **Cross-Domain UseCase calls**: not yet exercised — no Feature so far
  needs `budgeting` to invoke a `ledger` UseCase directly (today's
  `budgeting` Commands only touch `groups`/`groupTransactions`, and
  `AddTransactionHandler`/`UpdateTransactionHandler` already handle the
  transaction+link write together for the one place they currently
  overlap). When a Feature needs this — e.g. a future "settle a group
  transaction" flow — the mechanical answer is: the initiating Domain's
  Handler imports the other Domain's Handler function directly and calls
  it inline (both are plain functions over the same in-memory
  `LedgerData`, so there's no transaction boundary to coordinate — the
  outer `dispatch()` call still persists once, at the end).
- **Chart data prep**: resolved as reporting-owned. `truncatePath`,
  `labelFor`, `buildSankeyData`, and the grouped-totals math moved to
  `src/domains/reporting/services/reportBuilder.ts`, behind the
  `get-report-summary` Query. `PieChart.tsx`/`SankeyChart.tsx` only do
  SVG layout math (arc angles, sankey node positions) and color
  assignment — genuinely presentational, not business aggregation — so
  they were left as-is.
- **Receipt photos**: resolved as staying in Presentation. Nothing about
  capture → crop → compress is a business rule (the crop rectangle and
  JPEG quality are UI/format choices, not ledger logic), so
  `PhotoPicker.tsx`/`PhotoCropDialog.tsx`/`lib/utils/image.ts` are
  unchanged. A photo is just one more field on `AddTransactionCommand`'s/
  `UpdateTransactionCommand`'s payload once the user attaches one.

## Presentation-direct exception: pure input-shaping helpers

One clarification this document didn't originally spell out, needed once
the refactor got into specifics: a Domain Service that needs **no
repository/state access at all** — only values a component already has
in hand from user input (`normalizeAccountId(rawText)`) — may be imported
by Presentation directly while it shapes a Command payload, mirroring the
pattern's own "Presentation validates input and maps it to a Command"
step. The moment a Service needs to read `LedgerData` (accounts,
transactions, groups) it must go through a QueryHandler instead —
`suggestAccountPaths` (needs the account list) and `splitEqually` (kept
behind a Query even though its own inputs are state-free, since the
project's existing rule explicitly names budget-splitting as business
logic) are the concrete examples. Trivial formatting/lookups over Model
data a component already holds (`formatAmount`, `accountName`,
`dateBucket`, ...) are a third, simpler category — Presentation "view
helpers" per the pattern's own typical-contents list — and live in
`src/lib/utils/format.ts`, always directly importable.
