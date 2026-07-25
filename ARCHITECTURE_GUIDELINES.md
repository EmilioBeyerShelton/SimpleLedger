# SimpleLedger — Architecture Guidelines

This document adapts the **Domain-Oriented Layered Architecture** pattern
(four strict layers; business logic split into Domains → Features →
UseCases; a Command/Query split for how those UseCases are invoked) to
`portToReact/`. `src/` is organized into four top-level folders —
`infrastructure/`, `data/`, `business/`, `presentation/` — one per layer,
and that folder structure is the current, real structure this describes,
not an aspiration. `ARCHITECTURE.md` remains the accurate description of
the codebase's other details (platform/persistence specifics, UI, routing)
that this layout didn't change — read it alongside this file.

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

A second, later simplification specific to this app: the source pattern's
**Data Domain** (generic CRUD repositories, schema, migrations) and
**Infrastructure** (framework glue, agnostic reusable code) layers are
"below" Business in the dependency order, but which of the two owns
*which* piece of the persistence stack is a genuine per-project choice —
see "The four layers" below for how this project draws that line, which is
not the same split an earlier version of this refactor used (see
"History").

## The four layers

Dependencies point strictly downward. A layer may only depend on the
layer(s) below it — never sideways into an unrelated Domain, never
upward back into the layer(s) above.

```
Presentation        src/presentation/pages/, src/presentation/components/,
                     src/presentation/routes.tsx, src/presentation/App.tsx
      ↓
Business Domain      src/business/<domain>/, src/business/store/
      ↓
Data Domain          src/data/{web,ios,macos}/, src/data/types.ts,
                     src/data/normalize.ts, src/data/dataGuards.ts,
                     src/data/fixtures/, src/data/index.ts
      ↓
Infrastructure       src/infrastructure/db/, src/infrastructure/utils/
```

`src/main.tsx` (Vite's entry point, referenced by path from `index.html`)
and `src/vite-env.d.ts` (an ambient global declaration) sit outside all
four folders, at `src/` root — neither is owned by one layer.

### 1. Presentation

The only layer allowed to know about the UI framework, routing, and
"transport" in the client sense (DOM events, form state, route params).

- Pages (`src/presentation/pages/*`) and components
  (`src/presentation/components/*`, including `ui/` — shadcn/ui primitives
  are vendored Presentation code here, not a separate layer of their own)
  live here.
- A page/component's job: render state, collect user input, and call a
  Business Domain function to read or change something — a **Command**
  function (via the store, see below) to mutate, a **Query** function
  (imported directly from `@/business/<domain>`) to read. It never
  computes a balance, splits a budget, or decides what's valid — it calls
  into a Domain for that and renders what comes back.
- Request/response(-shaped) view models, input validation *at the form
  level* (required fields, input masks), and error-to-UI-message mapping
  belong here. Business-rule validation (e.g. "an account being deleted
  still has transactions") belongs in the Business Domain, not here.
- `src/business/store/useLedgerStore.ts` sits at the boundary between
  Presentation and Business Domain: it holds `LedgerData` in memory, and
  exposes every Domain's Commands as plain store methods
  (`useLedgerStore(s => s.addTransaction)`), but it does not itself
  contain business logic — see "Commands, Queries, and dependency
  injection" below. It's also the one file allowed to import from `@/data`
  (see "Layer-owned types and the mapper chain") — no other Business
  Domain file, and no Presentation file, ever imports `@/data` directly.
- Presentation reads what the store/Commands/Queries hand it — a Business
  Domain `LedgerData`/`Account`/... value — as read-only data to render or
  format (via `src/infrastructure/utils/format.ts`'s view helpers); it
  never mutates that value directly or forwards it into a second, business-
  logic-bearing computation of its own. See "Layer-owned types and the
  mapper chain" for why this boundary doesn't get a fourth parallel type
  the way Data ↔ Business does.

### 2. Business Domain

The only way into this layer is a **Command or Query function**.
Everything under `src/business/` lives here. No React, no DOM, no SQL —
pure TypeScript that's unit-testable without rendering anything.

Typical contents per Domain: Commands, Queries, Rules, Domain Models,
domain-specific validators and exceptions. `src/business/store/` (the
Zustand store) and `src/business/shared/` (the cross-Domain Model,
Mappers, `Repository` DI shape, and `nextId`) sit alongside the four
Domain folders — see "Domains, Features, and Commands/Queries" below.

### 3. Data Domain

`src/data/` — the three platform-specific `PersistenceAdapter`
implementations (`web/web.ts`, `ios/capacitor.ts`, `macos/electron.ts`),
plus what's shared across all three:

- `types.ts` — the `PersistenceAdapter` contract every adapter implements,
  and this layer's own `PersistedLedgerData`/`PersistedAccount`/...
  types (re-exported from Infrastructure's `Db*` types — see "Layer-owned
  types and the mapper chain").
- `index.ts` — platform detection (`detectPlatform()`) + adapter selection
  (`getPersistenceAdapter()`), and this layer's public surface: every
  re-export Business is allowed to import (`normalize`, `defaultData`,
  `generateDemoData`, `ensureImportFallbackAccount`, plus the
  `PersistenceAdapter`/`Persisted*` types). Business never imports
  `@/data/web`, `@/data/ios`, `@/data/macos`, `@/data/normalize`,
  `@/data/dataGuards`, or `@/data/fixtures` directly — only `@/data`.
- `normalize.ts` — `normalize()`/`defaultData()`, a direct port of the
  original `js/store.js` migration logic. Runs on every load, from every
  adapter, so old exports (even pre-React ones with legacy numeric account
  ids or inline `groupId`/`splits`) keep working.
- `dataGuards.ts` — `ensureImportFallbackAccount()`, a Data Domain-level
  invariant over the *whole* persisted dataset (as opposed to
  Infrastructure's `mapping.ts`, which only ever looks at one table at a
  time) — see that file's own comment for why it isn't in Infrastructure.
- `fixtures/demoData.ts` — `generateDemoData()`, the sample dataset "Load
  demo data" installs.

Existing project rule (`.claude/CLAUDE.md` #1) still applies: never import
a `src/data/web|ios|macos` adapter, or any of this layer's other internal
files, from outside `src/data/` itself — everything Business needs is
re-exported from `@/data`.

### 4. Infrastructure

Code with no business logic, reusable regardless of what the app is
about, and — per rule #2 below — never importing a Business Domain type.

- `src/infrastructure/db/` — the **generic, platform-agnostic** database
  layer every `src/data/` adapter calls into:
  - `drizzleSchema.ts` — the entities' storage shape, as a Drizzle
    `sqliteTable` schema (DDL is generated from this via `drizzle-kit`, not
    hand-written — see `./drizzle/`).
  - `ledgerTypes.ts` — `DbLedgerData`/`DbAccount`/... — the lowest-level,
    Infrastructure-owned declaration of the persisted-data shape (see
    "Layer-owned types and the mapper chain").
  - `mapping.ts` — `DbLedgerData` ⇄ Drizzle row transforms.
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
  - `sqlExecutor.ts` — the `SqlExecutor` contract.
  - `fixtures/demoData.ts`'s *fixture data itself* used to live here before
    this refactor; it's now at `src/data/fixtures/demoData.ts` since its
    return type (`PersistedLedgerData`) is Data Domain-owned, not
    Infrastructure-owned — see "Layer-owned types and the mapper chain".
- `src/infrastructure/utils/` — Presentation-facing view helpers and other
  agnostic utilities:
  - `format.ts` — formatting + trivial name-lookup view helpers
    (`formatAmount`, `accountName`, `dateBucket`, ...). Takes minimal
    *structural* types (`{ id: string; title: string }`, not a
    `business/shared/models.ts` import) so this stays a true Infrastructure
    file per the downward-only dependency rule.
  - `image.ts` — photo downscale/recompress. Framework glue (canvas/DOM),
    not a business rule.
  - `csv.ts` — dependency-free CSV parsing for the "Import transactions"
    feature.
  - `importParsing.ts` — free-text -> typed-value parsing for CSV cell
    contents (money/date heuristics). Pure, state-free, no business
    meaning of its own.
  - `cn.ts` — shadcn's `cn()` classname combinator (moved here from the old
    `lib/utils.ts`; `components.json`'s `utils` alias points at it).

Existing project rule (`.claude/CLAUDE.md` #8, #9, #10) still applies in
spirit, updated for Drizzle and the new layout: no hand-written SQL outside
this folder; schema changes go through `drizzle-kit generate`, never a
hand-edited migration; `electron/main.cjs` shares this folder's logic via a
build step (`electron/generated/db.cjs`) rather than a hand-duplicated
copy now; writes are incremental when a `previous` `DbLedgerData` is
available, full-replace otherwise.

## Layer-owned types and the mapper chain

Every layer that touches "the ledger data tree" (accounts, transactions,
groups, groupTransactions, settings) declares its **own** type for it,
rather than one shape being imported unchanged all the way from storage up
to the UI. This is a deliberate change from an earlier version of this
project (see "History"), driven by one rule: **a value read from a lower
layer must be converted into the calling layer's own type before it's used
or passed further up — never forwarded as-is.**

```
Infrastructure   DbLedgerData / DbAccount / ...      (src/infrastructure/db/ledgerTypes.ts)
      ↓ (Data re-exports Infrastructure's type under its own name)
Data Domain      PersistedLedgerData / PersistedAccount / ...   (src/data/types.ts)
      ↓ (Business converts, via mappers.ts — the one real Mapper)
Business Domain  LedgerData / Account / ...          (src/business/shared/models.ts)
      ↓ (Presentation reads Business Models as immutable render input)
Presentation     (no separate type — see below)
```

- **Infrastructure → Data** is a re-export, not a conversion:
  `src/data/types.ts` imports `DbLedgerData`/`DbAccount`/... from
  `src/infrastructure/db/ledgerTypes.ts` and re-exports them as
  `PersistedLedgerData`/`PersistedAccount`/.... Data Domain is allowed to
  depend downward on Infrastructure, so this is how Data "owns" the type
  (its own name, its own module) without a second, hand-duplicated
  declaration of the same six-table tree that could drift out of sync.
- **Data → Business is a real Mapper**, per the source pattern's own
  request-flow step ("A Mapper converts the Entity into a Business Domain
  Model"). `src/business/shared/mappers.ts`'s `toBusinessLedgerData()` and
  `toPersistedLedgerData()` are field-by-field conversions between
  `PersistedLedgerData` and this Domain's own `LedgerData`
  (`src/business/shared/models.ts`) — not a type cast — and
  `src/business/store/useLedgerStore.ts` is the *only* place that calls
  them, because it's the only file in the Business Domain allowed to talk
  to `@/data` at all (every Command only ever sees the already-converted
  `LedgerData`, since the store passes it in directly as a plain function
  argument — see "Commands, Queries, and how they're wired up").
  `business/settings/commands/loadDemoData.ts` and `clearData.ts` are the
  two Commands that also touch `@/data` (for `generateDemoData()` and
  `defaultData()`) and they follow the same rule: call `@/data`, then
  `toBusinessLedgerData()`, before the result is returned as the Command's
  next `LedgerData`.
- **Business → Presentation has no fourth type.** This is a deliberate,
  narrower scope decision, not an oversight: nothing in this app has ever
  needed Presentation's view of an `Account`/`Transaction` to differ in
  shape from the Business Model, and Presentation is the topmost layer —
  there's nothing further downstream for a "forwarded raw value" to
  eventually corrupt. The boundary is instead enforced by convention:
  Presentation treats whatever a Command/Query/the store hands it as
  read-only render input, and any actual transformation of that data for
  display goes through a named, Infrastructure-owned view helper
  (`formatAmount`, `accountName`, `dayGroupLabel`, ...) rather than through
  ad hoc component-local logic. If a future feature needs a Presentation-
  only shape (a derived/computed display field with no Business meaning,
  for instance), it should get the same treatment Data ↔ Business has: a
  named type + an explicit mapper function, not a widened `LedgerData`.
- **Why the fields are identical today, and why that doesn't make the
  separate declarations pointless:** nothing in this app has yet needed
  `DbAccount`/`PersistedAccount`/`Account` to actually differ — they all
  have the same `{ id, title }` shape right now. The three-declaration
  split still matters because it's the seam a future divergence would use
  (e.g. a computed field Business wants but storage doesn't, or a
  persisted field Business intentionally hides). A type alias
  (`type PersistedAccount = DbAccount`) would look identical today but
  would silently forward any future field straight through every layer
  above it; a real interface + a real mapper function means a future
  change to one layer's shape is a compile error everywhere the mapper
  hasn't been updated to cover it, not a silent pass-through.

## Domains, Features, and Commands/Queries

`src/business/` is organized **Domain → Feature**, where each Feature is
one file — no extra nesting, no split between a "Command object" file and
a "Handler" file. A Domain's public surface (`index.ts`) re-exports its
Commands and Queries directly — both are plain functions now (see
"Commands, Queries, and how they're wired up" below), so there's no
factory wrapping to do.

Current Domain split:

- **`ledger`** — accounts, transactions, and the double-entry balance
  rules that connect them. Owns the core "money moved from A to B" model.
- **`budgeting`** — groups, group transactions, and split logic.
- **`reporting`** — read-only aggregation for the Report tab (sankey/pie
  data prep). Query-only — no Commands.
- **`settings`** — app settings, first-run/demo-data onboarding.

Plus two cross-Domain folders that aren't Domains themselves:

- **`store/`** — `useLedgerStore.ts`, the Zustand store (see "1.
  Presentation" and "Commands, Queries, and how they're wired up").
- **`shared/`** — `models.ts` (the cross-Domain `LedgerData` Model and its
  sub-types), `mappers.ts` (the Data ↔ Business conversion), and
  `nextId.ts` (id generation — no business meaning of its own, shared by
  every Domain that creates a new Transaction/Group/GroupTransaction).

Each Domain folder:

```
src/business/ledger/
  models.ts                Re-exports this Domain's slice of
                            business/shared/models.ts (Account, Transaction)
  rules/
    accountInUseRule.ts     e.g. "can't delete an account with transactions"
    accountIdUniqueRule.ts
  commands/                 mutations — plain functions, no injected
    addTransaction.ts        dependency (see "Commands, Queries, and how
    updateTransaction.ts     they're wired up" below)
    deleteTransaction.ts
    saveAccount.ts
    deleteAccount.ts
  queries/                   pure reads — same shape as Commands, just
    accountBalance.ts         read-only
    accountPath.ts
    classifyAccount.ts
  index.ts                   re-exports every Command and Query function
                              directly — no factory, nothing to wire up
```

## Commands, Queries, and how they're wired up

This is the one place this app's implementation deliberately departs from
the source pattern's mechanics, not just its vocabulary. The source
pattern models a Command/Query as a **data object** (`{ type: '...',
...fields }`) dispatched through a bus that looks up the matching Handler
by that `type` string. That indirection earns its keep in a system with
real transport (HTTP, a queue) between the caller and the handler — it's
what lets a Command survive a network hop, get logged, retried, etc. None
of that applies here: a "Command" is a same-process, synchronous function
call, so it was simplified twice (see "History"): first by dropping the
`type`-string registry in favor of plain functions, then — the more recent
change — by dropping the dependency-injection layer those plain functions
were originally invoked through:

- **A Feature is a function — always the same shape.** One parameter (a
  small object whose shape is defined in the *same file*, right above the
  function) plus, as of this app's second simplification, an *explicit*
  `current: LedgerData` first parameter. A Query returns whatever it
  computes; a Command returns the next `LedgerData` (or a Result type —
  `{ ok: true; data: LedgerData } | { ok: false; error: string }` — for
  the two that can fail: `saveAccount`, `deleteAccount`). See any file
  under `commands/` or `queries/` for the shape.
- **Neither Commands nor Queries have an injected dependency anymore.**
  Both just take `current` (or the relevant slice of it) as a plain
  argument and return a plain result — a Command doesn't need to *reach
  out* for the current state or *push* its result anywhere; it's already
  included in what's passed in and handed back. This app used to give Commands
  read/write access to the store through a `Repository` interface
  (`{ getData(): LedgerData; setData(next: LedgerData): void }`) injected
  via a `createX(repo)` factory — real dependency injection, useful in a
  system where the caller and the callee might not be the same code. Here
  they always are: `business/store/useLedgerStore.ts` is the *only* thing
  that ever calls a Command, so the "injected dependency" was always
  going to be that store's own `get`/`set`, just handed to the Command
  through an extra layer of indirection instead of as a normal argument.
  Removing that layer didn't lose anything — a Command is exactly as
  testable (call it with a sample `LedgerData`, assert on what comes
  back), just with one fewer file and one fewer concept (`Repository`) to
  understand per Domain.
- **The store calls Commands directly and applies the result.**
  `useLedgerStore.ts` imports each Domain's module (`import * as ledger
  from '@/business/ledger'`, etc.) and wires every action the same way:
  read `get().data`, call the Command, `set({ data: result })` (or, for
  the two Result-returning Commands, only `set()` on the `ok: true`
  branch). A page calls `useLedgerStore(s => s.addTransaction)` and then
  `addTransaction(payload)`, exactly as before this change — Presentation
  never saw the `Repository`/factory machinery and doesn't see its
  removal either; this was entirely an internal simplification of how the
  store itself is authored.
- **Persistence is automatic, via Zustand's own `subscribe()`, not a
  hand-rolled choke point.** The old `Repository`-backed `mutate()`
  guaranteed every Command's result got persisted by construction (a
  Command couldn't set `data` any other way). Removing `Repository`
  needed a different way to keep that guarantee without reintroducing
  bookkeeping every action has to remember — `useLedgerStore.subscribe()`,
  registered once after the store is created, reacts to *any* change to
  `data` and persists it, regardless of which action caused the change.
  See that subscriber's own comment in `useLedgerStore.ts` for the one
  trade-off this involves (it also fires, harmlessly, right after the
  initial load).

Net effect: Presentation's contract is completely unchanged (it always
just called store methods with a plain parameter and got a plain result
back) — what changed is entirely internal to how `useLedgerStore.ts` is
authored: no `Repository`, no per-Domain factory, no `createX()` wrapping.

## Adaptation notes: where this app diverges from the source pattern

The source pattern assumes a backend service. A few places need explicit
translation:

1. **No controllers / HTTP, no Command/Query bus.** Presentation's
   "transport" is DOM events and React state, not HTTP requests, and a
   Command/Query here is a function call, not a message — see "Commands,
   Queries, and how they're wired up" above for the full reasoning.
   `useLedgerStore` plays the role a controller action plays in the
   source pattern (receive intent from the UI, call the right Domain
   function) without needing a dispatch/lookup mechanism to do it.

2. **No repository object at all, per-Domain or shared.** Because
   `LedgerData` is always fully loaded in memory (rule #10, full-replace
   writes) and never queried incrementally, there's no need for each
   Domain to define its own repository interface/implementation pair the
   way the source pattern's Business Domain layer does. This app went
   further than just consolidating that into one shared shape (an earlier
   version's `Repository` interface) — it removed the concept entirely:
   `useLedgerStore.ts` is the sole caller of every Command, so it just
   passes its own `data` in as a plain argument instead of injecting an
   object that wraps the same access. Don't build per-Domain SQL
   queries — that would violate rule #8 in `.claude/CLAUDE.md` and
   duplicate what `ledgerRepository.ts` already does for the whole tree.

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
   the same in-memory `LedgerData`; the store still only `set()`s and
   persists once, with whatever the outermost Command finally returns).
   Not yet exercised in this codebase — no Feature so far needs it.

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
`src/business/ledger/queries/accountPath.ts` alongside `suggestAccountPaths`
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
list — and live in `src/infrastructure/utils/format.ts`.

## History

The project-wide refactor into `src/domains/` originally used a literal
CQRS Command/Query-object-plus-bus mechanism (mirroring the source
pattern's mechanics, not just its structure). That was simplified to a
plain-functions-plus-DI-factory shape shortly after — same Domain/Feature
boundaries and the same layering rules, just without the `type`-string
registry indirection, which added complexity with no benefit in a
same-process SPA. If you find old references to "CommandHandler",
"QueryHandler", `dispatch()`, or `useLedgerStore`'s `query()` method
anywhere (comments, old branches), they describe that earlier,
since-replaced mechanism.

A third simplification removed the DI-factory layer itself: Commands and
Queries are now the plain functions described above with *no* injected
dependency (no `Repository`, no `createX(repo)`, no
`business/shared/repository.ts`) — `business/store/useLedgerStore.ts`
just calls them directly with its own `data`, and persistence, previously
guaranteed by routing every write through the `Repository`-backed
`mutate()`, is now guaranteed by `useLedgerStore.subscribe()` reacting to
any `data` change instead. If you find old references to `Repository`,
`createXCommands(repo)`, or `mutate()` as a store method (comments, old
branches), they describe that earlier, since-replaced mechanism — see
"Commands, Queries, and how they're wired up" above for what replaced it
and why.

A second refactor later moved the four layers from an
Infrastructure-owns-persistence/Data-Domain-owns-schema split (`src/lib/
persistence/` = Infrastructure, `src/lib/db/` = Data Domain, `src/domains/`
= Business Domain, `src/{components,pages}/` = Presentation, `src/types/
ledger.ts` = the one shared `LedgerData` shape used unchanged at every
layer) into the current `src/{infrastructure,data,business,presentation}/`
top-level split, where Data Domain instead means "the three platform-
specific `PersistenceAdapter`s" and Infrastructure means "the generic,
platform-agnostic DB schema/repository plus framework-free utils" — and
introduced the layer-owned-types-plus-mapper-chain rule described above in
place of the single shared `LedgerData` shape. If you find old references
to `src/lib/persistence`, `src/lib/db`, `src/domains`, `src/store`,
`src/types/ledger.ts`, or a single `LedgerData` type spanning every layer
unchanged, they describe that earlier structure.
