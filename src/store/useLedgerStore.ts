// The single source of truth for app state, and the boundary between the
// Presentation layer and the Business Domain (`src/domains/`) — see
// ARCHITECTURE_GUIDELINES.md. Replaces the original js/store.js
// `useStore()` hook + the mutation helpers that lived in js/app.js, both
// folded into one Zustand store so every page/component can select just
// the slice it needs instead of drilling props through a tree.
//
// Per ARCHITECTURE_GUIDELINES.md ("What changes in the store"), this file
// no longer contains business logic itself. `dispatch()`/`query()` are a
// small command/query bus: Presentation builds a Command or Query object
// (via a factory re-exported from `@/domains/<domain>`) and hands it here;
// this store looks up the matching CommandHandler/QueryHandler in the
// registry aggregated at `src/domains/index.ts` and calls it. This store's
// only remaining jobs are: hold the current `LedgerData` + `fileStatus`,
// route dispatched Commands/Queries to the right Domain Handler, and
// persist the result — never decide *what* a mutation should do.
//
// The file-linking/backup/init methods below (`connectExisting`,
// `connectNew`, `reconnect`, `disconnect`, `downloadBackup`,
// `uploadBackup`, `init`) are the one deliberate exception (see
// ARCHITECTURE_GUIDELINES.md's adaptation note #4 is about network zones;
// this is closer to note #2): they're direct Infrastructure passthroughs
// to the `PersistenceAdapter` port (rule #1 in .claude/CLAUDE.md), not
// Business Domain UseCases — there's no business rule in "open a file
// picker" or "read a linked file's bytes", so wrapping them in a Command
// would just be ceremony around what the source pattern's own Presentation
// layer already allows: calling Infrastructure directly for parts of the
// app that have no Business Domain content.
import { create } from 'zustand';
import type { LedgerData } from '@/types/ledger';
import type { Command, Query } from '@/domains/shared/cqrs';
import { commandHandlers, queryHandlers } from '@/domains';
import { getPersistenceAdapter } from '@/lib/persistence';
import type { PersistenceAdapter, FileLinkStatus } from '@/lib/persistence/types';
import { normalize, defaultData } from '@/lib/persistence/normalize';

interface LedgerState {
  data: LedgerData | null;
  loading: boolean;
  fileStatus: FileLinkStatus;
  adapter: PersistenceAdapter | null;

  init: () => Promise<void>;

  // Central mutation entry point — mirrors store.js's `update()`. Only
  // ever called from `dispatch()` below and from the adapter-passthrough
  // methods at the bottom of this file, never from Presentation directly.
  mutate: (updater: (prev: LedgerData) => LedgerData) => void;

  /** Routes a Command to its Domain's CommandHandler (see
   * `src/domains/index.ts`), persists the Handler's returned `LedgerData`
   * if it actually changed, and returns the Handler's `Result`. */
  dispatch: <R>(command: Command<R>) => R;
  /** Routes a Query to its Domain's QueryHandler and returns its
   * `QueryResult`. Read-only — never touches `mutate()`. */
  query: <R>(query: Query<R>) => R;

  connectExisting: () => Promise<void>;
  connectNew: () => Promise<void>;
  reconnect: () => Promise<void>;
  disconnect: () => Promise<void>;
  downloadBackup: () => Promise<void>;
  uploadBackup: (file: File) => Promise<{ ok: boolean; error?: string }>;
}

// Module-scoped (not store state) so it survives independently of
// re-renders and is shared across every call site. `init()` needs to be
// idempotent: React 18 StrictMode deliberately double-invokes effects in
// dev (mount -> cleanup -> mount again) to surface exactly this kind of
// bug, and App.tsx's `useEffect(() => { init(); }, [])` has no cleanup to
// prevent a second call. Without this guard, a second `loadInitial()` call
// re-runs `WebPersistenceAdapter.openDb()`, which spins up a second Worker
// that tries to claim the same OPFS SAHPool VFS the first one still holds
// open — surfaces as `NoModificationAllowedError: ... createSyncAccessHandle
// ... cannot be created if there is another open Access Handle`. Memoizing
// the in-flight/completed promise means every caller (StrictMode's second
// effect run, or anything else that calls `init()`) gets the same result
// instead of re-running the adapter's setup.
let initPromise: Promise<void> | null = null;

export const useLedgerStore = create<LedgerState>((set, get) => ({
  data: null,
  loading: true,
  fileStatus: { supported: false, linked: false, name: null, needsReconnect: false, error: null },
  adapter: null,

  init: () => {
    if (!initPromise) {
      initPromise = (async () => {
        const adapter = await getPersistenceAdapter();
        const { data, fileStatus } = await adapter.loadInitial();
        set({ data, fileStatus, adapter, loading: false });
      })();
    }
    return initPromise;
  },

  mutate: updater => {
    const { data, adapter } = get();
    if (!data) return;
    const next = updater(data);
    set({ data: next });
    adapter?.persistLocal(next);
    adapter?.writeLinkedFile(next).then(status => {
      if (status) set({ fileStatus: status });
    });
  },

  dispatch: command => {
    const { data } = get();
    if (!data) throw new Error('useLedgerStore.dispatch: called before init() resolved.');
    const handler = commandHandlers[command.type];
    if (!handler) throw new Error(`useLedgerStore.dispatch: no CommandHandler registered for "${command.type}".`);
    const { data: nextData, result } = handler(data, command);
    // Reference equality, not a deep diff — every Handler that rejects a
    // Command returns the exact `data` it was given (see CommandOutcome's
    // comment in src/domains/shared/cqrs.ts) rather than a clone, so this
    // is how a rejected Command (e.g. deleting an in-use account) skips
    // persisting/re-rendering, mirroring the pre-refactor `deleteAccount`.
    if (nextData !== data) get().mutate(() => nextData);
    // The registry is intentionally untyped internally (Record<string,
    // CommandHandler<any>>) — see cqrs.ts's header comment on the R
    // phantom type. This `any` cast is the one place that "type safety at
    // the edges, loose typing in the bus itself" tradeoff becomes visible.
    return result as any;
  },

  query: q => {
    const { data } = get();
    if (!data) throw new Error('useLedgerStore.query: called before init() resolved.');
    const handler = queryHandlers[q.type];
    if (!handler) throw new Error(`useLedgerStore.query: no QueryHandler registered for "${q.type}".`);
    return handler(data, q) as any;
  },

  connectExisting: async () => {
    const { adapter } = get();
    const result = await adapter?.connectExisting();
    if (result) set({ data: result.data, fileStatus: result.fileStatus });
    else if (adapter) set({ fileStatus: adapter.getFileStatus() });
  },

  connectNew: async () => {
    const { adapter } = get();
    const result = await adapter?.connectNew();
    if (result) set({ data: result.data, fileStatus: result.fileStatus });
    else if (adapter) set({ fileStatus: adapter.getFileStatus() });
  },

  reconnect: async () => {
    const { adapter } = get();
    const result = await adapter?.reconnect();
    if (result) set({ data: result.data, fileStatus: result.fileStatus });
    else if (adapter) set({ fileStatus: adapter.getFileStatus() });
  },

  disconnect: async () => {
    const { adapter } = get();
    await adapter?.disconnect();
    if (adapter) set({ fileStatus: adapter.getFileStatus() });
  },

  downloadBackup: async () => {
    const { adapter, data } = get();
    if (!adapter || !data) return;
    await adapter.downloadBackup(data);
  },

  uploadBackup: async file => {
    const { adapter } = get();
    if (!adapter) return { ok: false, error: 'No storage adapter available.' };
    try {
      const parsed = normalize(await adapter.uploadBackup(file));
      get().mutate(() => parsed);
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Could not read that file.' };
    }
  }
}));

// Exported for tests / the empty-state fallback in App.tsx.
export { defaultData };
