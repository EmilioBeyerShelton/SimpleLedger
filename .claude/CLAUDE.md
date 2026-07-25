# Project rules — SimpleLedger (portToReact)

Read `ARCHITECTURE.md` first for the why. This file is the how — rules to
follow when adding or changing code here.

`src/` is organized into four strict layers — `infrastructure/`, `data/`,
`business/`, `presentation/` — per the Domain-Oriented Layered Architecture
pattern described in `ARCHITECTURE_GUIDELINES.md`. Dependencies point
strictly downward: Presentation depends on Business, Business depends on
Data, Data depends on Infrastructure — never the reverse, and never a
layer reaching two levels down (Presentation must not import from `@/data`
or `@/infrastructure` directly; Business must not import from
`@/infrastructure` directly).

## Non-negotiables

1. **Never import a platform-specific persistence adapter outside
   `src/data/`.** Pages, components, and the Zustand store (`src/business
   /store/useLedgerStore.ts`) talk to the `PersistenceAdapter` interface
   (`src/data/types.ts`) only, via `getPersistenceAdapter()`
   (`src/data/index.ts`). If you need a new persistence capability, add it
   to the interface and implement it in all three adapters
   (`src/data/web/web.ts`, `src/data/ios/capacitor.ts`,
   `src/data/macos/electron.ts`) — not just the one you're testing against.
2. **Each layer owns its own type; a value read from a lower layer must be
   converted, never forwarded raw, before it crosses back up to the layer
   above.** There are three declarations of the same conceptual "ledger
   data" tree, one per layer that touches it, and they're deliberately
   *not* type aliases of one another:
   - `src/infrastructure/db/ledgerTypes.ts` — `DbLedgerData`/`DbAccount`/...,
     the row-mapped shape `ledgerRepository.ts` reads/writes.
   - `src/data/types.ts` — `PersistedLedgerData`/`PersistedAccount`/..., the
     Data Domain's own name for the same shape (a re-export of the `Db*`
     types — Data is allowed to depend on Infrastructure, so this is how
     Data "owns" the type without a second, drift-prone declaration).
   - `src/business/shared/models.ts` — `LedgerData`/`Account`/..., the
     Business Domain's Model. Every Command/Query/the store is written
     against *this* type, never `Persisted*` or `Db*`.

   `src/business/shared/mappers.ts`'s `toBusinessLedgerData()`/
   `toPersistedLedgerData()` are the only functions allowed to convert
   between the Data Domain's shape and the Business Domain's — and
   `src/business/store/useLedgerStore.ts` is the only file allowed to call
   them (see that file for why: it's the sole place Business talks to
   `@/data`). Don't import `PersistedLedgerData`/`Db*` types into a Command,
   Query, or component; don't import `LedgerData` (the Business Model) into
   `src/data/` or `src/infrastructure/`. Field shapes happen to be
   identical across all three declarations today — nothing in this app has
   needed them to diverge yet — but that's exactly why this rule matters:
   the mapper functions are the seam a future divergence would use, and a
   raw type alias would erase that seam silently. See
   `ARCHITECTURE_GUIDELINES.md`'s "Layer-owned types and the mapper chain"
   for the full reasoning, including why the Business → Presentation
   boundary is *not* given a fourth parallel type (a deliberate, documented
   scope decision, not an oversight).
3. **Business logic stays in `src/business/`, not in
   `src/presentation/components/`/`pages/` or the store.** Balance math,
   budget splitting, report aggregation, and the to-account classifier are
   Commands/Queries owned by the `ledger`/`budgeting`/`reporting`/`settings`
   Domain that has them (see `ARCHITECTURE_GUIDELINES.md`) — plain
   functions, one file per Feature under that Domain's
   `commands/`/`queries/`. Queries are pure (no store involvement —
   Presentation imports them directly from `@/business/<domain>` and calls
   them with data it already has, e.g. `getAccountBalance({ accountId,
   transactions: data.transactions })`). Commands are plain functions too
   — `(current: LedgerData, params) => LedgerData` (or a Result type for
   the two that can fail) — with no injected dependency; `useLedgerStore.ts`
   is the only caller, reading its own `data`, calling the Command, and
   `set()`ing whatever comes back, exposed as an ordinary store method
   (`useLedgerStore(s => s.addTransaction)`) — never call a Command
   directly from a page. Persistence isn't threaded through each Command by
   hand: `useLedgerStore.ts` registers a single `useLedgerStore.subscribe()`
   callback once, after `create()`, that reacts to any change to `data` and
   persists it (see rule #10). The one documented exception: pure,
   state-free input-shaping
   helpers a component uses while composing a Command's payload (e.g.
   `normalizeAccountId`) may be imported directly — see
   `ARCHITECTURE_GUIDELINES.md`'s note on this. Trivial formatting/lookup
   "view helpers" (`formatAmount`, `accountName`, `dateBucket`, ...) live in
   `src/infrastructure/utils/format.ts` and are always fine to import
   directly; they don't encode a business rule, and (per rule #2's
   downward-only dependency direction) they take structurally-typed
   parameters rather than importing `Account`/`Group` from
   `business/shared/models.ts`.
4. **shadcn/ui components in `src/presentation/components/ui/` are
   vendored, not npm packages.** Edit them directly when you need a
   variant; don't wrap them in another abstraction layer. If you add a new
   shadcn primitive, follow the existing file shape (Radix primitive +
   `cva` + `cn()`, `forwardRef`, `displayName`) — `components.json`'s
   aliases already point the shadcn CLI at `src/presentation/components`.
5. **Mobile-first.** Default Tailwind classes target the narrow/mobile
   layout; use `sm:`/`md:` to progressively enhance for wider viewports.
   Test any new page or dialog at ~375px width before calling it done.
   Respect safe-area insets (`.safe-bottom` utility, or
   `env(safe-area-inset-*)` directly) for anything pinned to a screen
   edge.
6. **No `localStorage`/`indexedDB` calls in `src/presentation/` or the
   store.** Those live inside `src/data/web/web.ts`,
   `src/data/ios/capacitor.ts`, and `src/data/macos/electron.ts` only, and
   only for *metadata* (the linked file's handle/display name) — never
   ledger data itself, which lives in SQLite. The macOS adapter's
   `localStorage` use is the same: just the linked-file *path* string.
7. **Keep each ported file's header comment pointing at its original.**
   When you touch a file that says "Port of js/components/X.js", keep that
   provenance comment accurate, or remove it once the code has diverged
   enough that the comparison is no longer useful — don't leave it stale.
8. **No hand-written SQL strings outside `src/infrastructure/db/`.** Schema
   lives in `src/infrastructure/db/drizzleSchema.ts` (a Drizzle
   `sqliteTable` schema — the single source of truth for web, iOS, *and*
   macOS); reads/writes go through `drizzle-orm`'s query builder in
   `ledgerRepository.ts` (`readLedgerData()`/`writeLedgerData()`), not raw
   `SELECT`/`INSERT` strings. The three `src/data/` adapters only ever hand
   `ledgerRepository.ts` a `SqlExecutor` (or, for Electron, a
   `makeSyncExecutor`-wrapped `better-sqlite3` connection) — they never
   write SQL themselves.
9. **Schema changes go through `drizzle-kit generate`, never a
   hand-edited `CREATE TABLE`/`ALTER TABLE`.** Change
   `src/infrastructure/db/drizzleSchema.ts`, then run `npx drizzle-kit
   generate` to produce a new versioned file under `./drizzle/` — don't
   hand-edit anything already generated there. Every platform applies
   pending migrations at startup via `runMigrations()`
   (`src/infrastructure/db/migrations/runner.ts`), which also handles
   bootstrapping installs that predate the migration system (see that
   file's own comment) — there's no more "add a best-effort `ALTER TABLE`
   and swallow the error" pattern to replicate.
   `electron/main.cjs` shares this exact logic (plus
   `ledgerRepository.ts`'s read/write functions) via
   `electron/generated/db.cjs`, an esbuild bundle of
   `src/infrastructure/db/migrations/electronEntry.ts` produced by
   `npm run build:electron-db` (wired into `electron:dev`/
   `electron:preview`/`electron:build` already — you don't need to run it
   by hand in normal development, but do re-run it, or one of those
   scripts, before testing an Electron build after touching
   `src/infrastructure/db/**`). `electron/generated/` is build output,
   gitignored — never hand-edit or commit it.
10. **Local-store writes are incremental by default, full-replace when
    there's no meaningful "previous."** `writeLedgerData(exec, data,
    previous)` diffs each table against `previous` and only
    `INSERT`/`UPDATE`/`DELETE`s the rows that actually changed (see
    `src/infrastructure/db/diff.ts` + `ledgerRepository.ts`) — both `data`
    and `previous` here are the Data Domain's `PersistedLedgerData`;
    `useLedgerStore.ts`'s `subscribe()` callback gets the in-memory business
    `LedgerData` `previous` state for free as its `prevState.data` argument
    (Zustand hands every subscriber the state right before the update),
    converts both it and the next state through `toPersistedLedgerData()`
    (rule #2), and passes the pair through
    `PersistenceAdapter.persistLocal(data, previous)`. Omitting `previous`
    (linked-file mirrors, manual backup/restore, connecting to a different
    database — anywhere the *entire* dataset is being replaced, not edited)
    falls back to the old wipe-then-reinsert strategy, which is still
    correct there. One consequence of persistence being driven by
    `subscribe()` rather than by each Command explicitly: it can't tell "a
    real edit" apart from "a fresh load," so it also fires once, harmlessly,
    right after the very first `init()` load, with `previous` undefined —
    a redundant full wipe-then-reinsert of already-identical data, once per
    app launch. See `useLedgerStore.ts`'s own comment above the
    `subscribe()` call for the full reasoning. Commands themselves
    (`src/business/<domain>/commands/`) are unaffected by any of this —
    they still just compute and return the next whole business `LedgerData`
    tree; the diffing happens entirely inside `src/infrastructure/db/`, and
    the Persisted/Business conversion happens entirely inside the store —
    neither is a `src/business/<domain>` concern.
11. **Manual backup/restore (`downloadBackup`/`uploadBackup`) produces and
    consumes raw `.sqlite3` files, on every platform, matching the
    live/linked stores.** Don't make backups go back to JSON. `uploadBackup()`
    must still run its result through `normalize()` (`src/data/normalize.ts`)
    before it reaches the store, so legacy shapes inside a restored
    database are still handled — but the wire format at the platform
    boundary (web: exported OPFS bytes; macOS: a temp-file round trip
    through `better-sqlite3`; iOS: the plugin's native `.db` file read/
    written directly) is SQLite, not JSON.
12. **Only comment what actually needs explaining.** A comment should
    carry information the code itself can't — *why* a decision was made,
    a non-obvious tradeoff, a gotcha, a rule the code is enforcing. Don't
    add a comment that just restates what the next line already says
    plainly (`// increment i` above `i++`, `// the account list` above
    `const accounts = ...`). If a comment would just repeat the code in
    English, skip it — trust the variable/function names to carry that.

## Adding a feature

Follow `ARCHITECTURE_GUIDELINES.md`'s Domain/Feature shape — see
`src/business/ledger/commands/addTransaction.ts` for a Command example and
`src/business/reporting/queries/reportSummary.ts` for a Query example.

1. Extend `src/business/shared/models.ts`'s `LedgerData`/`normalize()`
   (`src/data/normalize.ts`) if the data shape changes — and
   `src/infrastructure/db/ledgerTypes.ts` + `drizzleSchema.ts` +
   `mapping.ts` if the change needs to be persisted (see rule #9). Update
   `src/business/shared/mappers.ts`'s two conversion functions to carry the
   new field across the Data ↔ Business boundary.
2. Pick the owning Domain (`ledger`, `budgeting`, `reporting`, `settings`
   — or a new one, added to this list). Decide Command or Query: does it
   mutate `LedgerData`? Add a file under that Domain's `commands/`,
   exporting a plain function `(current: LedgerData, params) => LedgerData`
   (or a Result type if it can fail; params interface defined in the same
   file), using `rules/` for any validation (add new ones there if the
   logic doesn't exist yet). Read-only? Add a plain function under
   `queries/` instead — same shape, just no `current` mutation, no
   injected dependency, just the data it needs as an explicit parameter.
   Either way, wire it into that Domain's `index.ts` by re-exporting the
   function (and its param/result types) directly — no factory, nothing
   else to wire up.
3. Never add persistence logic to a new Command — `useLedgerStore.ts`'s
   action wraps your Command in `applyUpdate(yourCommand(get().data!,
   params))`, and the store-wide `useLedgerStore.subscribe()` callback
   (registered once, after `create()`) picks up the resulting `data` change
   and persists it automatically. Do add the new action itself to
   `useLedgerStore.ts` by hand (there's no factory to spread it in for
   you) — a one-line closure calling your Command, matching the existing
   actions' shape. The store only grows methods beyond that for genuine
   `PersistenceAdapter` passthroughs (file linking, backup), same as
   `connectExisting`/`downloadBackup` today.
4. Build the UI in `src/presentation/pages/` or `components/`, using
   existing `ui/` primitives before adding new ones. Presentation calls a
   Command via `useLedgerStore(s => s.theCommand)` and a Query by importing
   it directly from `@/business/<domain>` — it doesn't reach into a
   Domain's `rules/` or call a Command directly itself, and it never
   imports from `@/data` or `@/infrastructure` directly (rule #2).
5. Update `ARCHITECTURE.md` and/or `ARCHITECTURE_GUIDELINES.md` if you
   changed the shape of something documented there (data shape,
   persistence contract, layer/Domain boundaries).

## Testing before you call something done

- `npm run build` (runs `tsc --noEmit` then `vite build`) must pass clean.
- Manually check the feature at mobile width in the web build
  (`npm run dev`, resize devtools to ~375px) — that's the fastest
  feedback loop and it's what iOS will render.
- If you touched a `PersistenceAdapter` method, reason through all three
  implementations (`src/data/web/`, `src/data/ios/`, `src/data/macos/`),
  not just web (which is what you're likely running locally). The macOS/
  iOS ones can't be smoke-tested without an Xcode/Electron build, so read
  them carefully instead.
- If you touched `src/infrastructure/db/drizzleSchema.ts`, run `npx
  drizzle-kit generate` to produce the migration before calling the change
  done — `tsc` won't catch a schema change that never got a migration.
- If you touched anything under `src/infrastructure/db/` or
  `src/infrastructure/db/migrations/`, re-run `npm run build:electron-db`
  (or just `npm run electron:preview`, which does it for you) before
  trusting an Electron test — `tsc` doesn't know `electron/generated/db.cjs`
  exists and won't tell you it's stale.

## Commit hygiene

- A Husky pre-commit hook (`.husky/pre-commit`) runs `lint-staged`, which
  runs `prettier --write` on every staged `.ts`/`.tsx`/`.js`/`.jsx`/
  `.cjs`/`.mjs`/`.json`/`.css` file before the commit is created — see
  `.prettierrc.json`/`.prettierignore`. `electron/main.cjs` and every
  `.md` file are excluded (see `.prettierignore`'s comments for why); run
  `npm run format` to format everything else in the repo by hand,
  `npm run format:check` to check without writing.
- Don't commit `ios/`, `dist/`, `dist-electron/`, or `node_modules/` — see
  `.gitignore`. `ios/` is regenerated by `npx cap add ios` /
  `npx cap sync`.
- Keep the original vanilla-JS app at the repo root untouched by changes
  in `portToReact/` — they're independent; this is a from-scratch port,
  not a migration that deletes the old one.
