# Project rules — SimpleLedger (portToReact)

Read `ARCHITECTURE.md` first for the why. This file is the how — rules to
follow when adding or changing code here.

## Non-negotiables

1. **Never import platform-specific persistence code outside `src/lib/persistence/`.**
   Pages, components, and the Zustand store talk to the `PersistenceAdapter`
   interface (`src/lib/persistence/types.ts`) only. If you need a new
   persistence capability, add it to the interface and implement it in all
   three adapters (`web.ts`, `capacitor.ts`, `electron.ts`) — not just the
   one you're testing against.
2. **One data shape, everywhere.** `LedgerData` (`src/types/ledger.ts`) is
   the schema. Don't add platform-specific fields to it. Any new field
   must be optional/backfillable so old exports still `normalize()`
   correctly — update `src/lib/persistence/normalize.ts` in the same
   change if the shape grows.
3. **Business logic stays in `src/domains/`, not in components or the
   store.** Balance math, budget splitting, report aggregation, and the
   to-account classifier are Queries/Commands owned by the
   `ledger`/`budgeting`/`reporting`/`settings` Domain that has them (see
   `ARCHITECTURE_GUIDELINES.md`) — plain functions, one file per Feature
   under that Domain's `commands/`/`queries/`. Queries are pure (no store
   involvement — Presentation imports them directly from
   `@/domains/<domain>` and calls them with data it already has, e.g.
   `getAccountBalance({ accountId, transactions: data.transactions })`).
   Commands need persistence, so they're the one place this app uses
   dependency injection: each exports `createX(repo)`, and
   `useLedgerStore.ts` calls that factory once and exposes the result as
   an ordinary store method (`useLedgerStore(s => s.addTransaction)`) —
   never call a Command's factory directly from a page. The one documented
   exception: pure, state-free input-shaping helpers a component uses
   while composing a Command's payload (e.g. `normalizeAccountId`) may be
   imported directly — see `ARCHITECTURE_GUIDELINES.md`'s note on this.
   Trivial formatting/lookup "view helpers" (`formatAmount`, `accountName`,
   `dateBucket`, ...) live in `src/lib/utils/format.ts` and are always fine
   to import directly; they don't encode a business rule.
4. **shadcn/ui components in `src/components/ui/` are vendored, not npm
   packages.** Edit them directly when you need a variant; don't wrap them
   in another abstraction layer. If you add a new shadcn primitive, follow
   the existing file shape (Radix primitive + `cva` + `cn()`,
   `forwardRef`, `displayName`).
5. **Mobile-first.** Default Tailwind classes target the narrow/mobile
   layout; use `sm:`/`md:` to progressively enhance for wider viewports.
   Test any new page or dialog at ~375px width before calling it done.
   Respect safe-area insets (`.safe-bottom` utility, or
   `env(safe-area-inset-*)` directly) for anything pinned to a screen
   edge.
6. **No `localStorage`/`indexedDB` calls in components or the store.**
   Those live inside `WebPersistenceAdapter` only, and only for
   *metadata* (the linked file's handle/display name) — never ledger data
   itself, which lives in SQLite. The macOS adapter's `localStorage` use
   is the same: just the linked-file *path* string (see `electron.ts`).
7. **Keep each ported file's header comment pointing at its original.**
   When you touch a file that says "Port of js/components/X.js", keep that
   provenance comment accurate, or remove it once the code has diverged
   enough that the comparison is no longer useful — don't leave it stale.
8. **No hand-written SQL strings outside `src/lib/db/`.** Schema lives in
   `src/lib/db/drizzleSchema.ts` (a Drizzle `sqliteTable` schema — the
   single source of truth for web, iOS, *and* macOS); reads/writes go
   through `drizzle-orm`'s query builder in `ledgerRepository.ts`
   (`readLedgerData()`/`writeLedgerData()`), not raw `SELECT`/`INSERT`
   strings. Adapters (`web.ts`, `capacitor.ts`, `electron/main.cjs`) only
   ever hand `ledgerRepository.ts` a `SqlExecutor` (or, for Electron, a
   `makeSyncExecutor`-wrapped `better-sqlite3` connection) — they never
   write SQL themselves.
9. **Schema changes go through `drizzle-kit generate`, never a
   hand-edited `CREATE TABLE`/`ALTER TABLE`.** Change
   `src/lib/db/drizzleSchema.ts`, then run `npx drizzle-kit generate` to
   produce a new versioned file under `./drizzle/` — don't hand-edit
   anything already generated there. Every platform applies pending
   migrations at startup via `runMigrations()`
   (`src/lib/db/migrations/runner.ts`), which also handles bootstrapping
   installs that predate the migration system (see that file's own
   comment) — there's no more "add a best-effort `ALTER TABLE` and
   swallow the error" pattern to replicate.
   `electron/main.cjs` shares this exact logic (plus
   `ledgerRepository.ts`'s read/write functions) via
   `electron/generated/db.cjs`, an esbuild bundle of
   `src/lib/db/migrations/electronEntry.ts` produced by
   `npm run build:electron-db` (wired into `electron:dev`/
   `electron:preview`/`electron:build` already — you don't need to run it
   by hand in normal development, but do re-run it, or one of those
   scripts, before testing an Electron build after touching
   `src/lib/db/**`). `electron/generated/` is build output, gitignored —
   never hand-edit or commit it.
10. **Local-store writes are incremental by default, full-replace when
    there's no meaningful "previous."** `writeLedgerData(exec, data,
    previous)` diffs each table against `previous` and only
    `INSERT`/`UPDATE`/`DELETE`s the rows that actually changed (see
    `src/lib/db/diff.ts` + `ledgerRepository.ts`) — `useLedgerStore.ts`'s
    `mutate()` always has the in-memory `previous` state on hand and
    passes it through `PersistenceAdapter.persistLocal(data, previous)`.
    Omitting `previous` (linked-file mirrors, manual backup/restore,
    connecting to a different database — anywhere the *entire* dataset is
    being replaced, not edited) falls back to the old wipe-then-reinsert
    strategy, which is still correct there. Commands themselves are
    unaffected by any of this — they still just compute the next whole
    `LedgerData` tree and call `repo.setData(next)`; the diffing happens
    entirely inside the Data Domain, not in `src/domains/`.
11. **Manual backup/restore (`downloadBackup`/`uploadBackup`) produces and
    consumes raw `.sqlite3` files, on every platform, matching the
    live/linked stores.** Don't make backups go back to JSON. `uploadBackup()`
    must still run its result through `normalize()` before it reaches the
    store, so legacy shapes inside a restored database are still handled —
    but the wire format at the platform boundary (web: exported OPFS
    bytes; macOS: a temp-file round trip through `better-sqlite3`; iOS: the
    plugin's native `.db` file read/written directly) is SQLite, not JSON.
12. **Only comment what actually needs explaining.** A comment should
    carry information the code itself can't — *why* a decision was made,
    a non-obvious tradeoff, a gotcha, a rule the code is enforcing. Don't
    add a comment that just restates what the next line already says
    plainly (`// increment i` above `i++`, `// the account list` above
    `const accounts = ...`). If a comment would just repeat the code in
    English, skip it — trust the variable/function names to carry that.

## Adding a feature

Follow `ARCHITECTURE_GUIDELINES.md`'s Domain/Feature shape — see
`src/domains/ledger/commands/addTransaction.ts` for a Command example and
`src/domains/reporting/queries/reportSummary.ts` for a Query example.

1. Extend `LedgerData`/`normalize()` if the data shape changes.
2. Pick the owning Domain (`ledger`, `budgeting`, `reporting`, `settings`
   — or a new one, added to this list). Decide Command or Query: does it
   mutate `LedgerData`? Add a file under that Domain's `commands/`,
   exporting `createX(repo: Repository)` (params interface defined in the
   same file), using `rules/` for any validation (add new ones there if
   the logic doesn't exist yet). Read-only? Add a plain function under
   `queries/` instead — no factory, no injected dependency, just the data
   it needs as an explicit parameter. Either way, wire it into that
   Domain's `index.ts` (commands go through `createXCommands(repo)`;
   queries are just re-exported).
3. Never add a new method to `useLedgerStore.ts` by hand — Commands reach
   the store automatically via the `createXCommands(repo)` spread in
   `create()`. The store only grows new methods for genuine
   `PersistenceAdapter` passthroughs (file linking, backup), same as
   `connectExisting`/`downloadBackup` today.
4. Build the UI in `pages/` or `components/`, using existing `ui/`
   primitives before adding new ones. Presentation calls a Command via
   `useLedgerStore(s => s.theCommand)` and a Query by importing it
   directly from `@/domains/<domain>` — it doesn't reach into a Domain's
   `rules/` or construct a `Repository` itself.
5. Update `ARCHITECTURE.md` and/or `ARCHITECTURE_GUIDELINES.md` if you
   changed the shape of something documented there (data shape,
   persistence contract, routing, Domain boundaries).

## Testing before you call something done

- `npm run build` (runs `tsc --noEmit` then `vite build`) must pass clean.
- Manually check the feature at mobile width in the web build
  (`npm run dev`, resize devtools to ~375px) — that's the fastest
  feedback loop and it's what iOS will render.
- If you touched a `PersistenceAdapter` method, reason through all three
  implementations, not just web (which is what you're likely running
  locally). The macOS/iOS ones can't be smoke-tested without an Xcode/
  Electron build, so read them carefully instead.
- If you touched `src/lib/db/drizzleSchema.ts`, run `npx drizzle-kit
  generate` to produce the migration before calling the change done —
  `tsc` won't catch a schema change that never got a migration.
- If you touched anything under `src/lib/db/` or `src/lib/db/migrations/`,
  re-run `npm run build:electron-db` (or just `npm run electron:preview`,
  which does it for you) before trusting an Electron test — `tsc` doesn't
  know `electron/generated/db.cjs` exists and won't tell you it's stale.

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
