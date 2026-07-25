// The single source of truth for app state. Replaces the original
// js/store.js `useStore()` hook + the mutation helpers that lived in
// js/app.js — both are folded into one Zustand store so every
// page/component can select just the slice it needs instead of drilling
// props through a tree.
//
// Business logic lives in `src/domains/` (see ARCHITECTURE_GUIDELINES.md),
// not here. Each Domain's mutating Commands are plain functions that need
// one dependency injected — read/write access to the current `LedgerData`
// — so `createXCommands(repo)` factories build them once, right here,
// closing over the `repo` object below, and this store just spreads the
// results into its own state so every page can call e.g.
// `useLedgerStore(s => s.addTransaction)` exactly like before this
// Domain split existed. Pure Queries need no such wiring — they're plain
// functions Presentation imports directly from `@/domains/<domain>` and
// calls with data it already has (see any `queries/*.ts` file's comment).
//
// Persistence is delegated entirely to a PersistenceAdapter (web /
// Capacitor / Electron — see src/lib/persistence). This store doesn't know
// or care which platform it's running on. The file-linking/backup methods
// at the bottom (`connectExisting`, `downloadBackup`, etc.) talk to that
// adapter directly rather than through a Domain — there's no business
// rule in "open a file picker", so wrapping them in a Command would just
// be ceremony (see ARCHITECTURE_GUIDELINES.md's note on this).
import { create } from 'zustand';
import type { LedgerData } from '@/types/ledger';
import type { Repository } from '@/domains/shared/repository';
import { createLedgerCommands } from '@/domains/ledger';
import { createBudgetingCommands } from '@/domains/budgeting';
import { createSettingsCommands } from '@/domains/settings';
import { getPersistenceAdapter } from '@/lib/persistence';
import type { PersistenceAdapter, FileLinkStatus } from '@/lib/persistence/types';
import { normalize, defaultData } from '@/lib/persistence/normalize';
import { ensureImportFallbackAccount } from '@/lib/db/mapping';

type LedgerCommands = ReturnType<typeof createLedgerCommands>;
type BudgetingCommands = ReturnType<typeof createBudgetingCommands>;
type SettingsCommands = ReturnType<typeof createSettingsCommands>;

interface LedgerState extends LedgerCommands, BudgetingCommands, SettingsCommands {
  data: LedgerData | null;
  loading: boolean;
  fileStatus: FileLinkStatus;
  adapter: PersistenceAdapter | null;

  init: () => Promise<void>;

  // Central mutation entry point — mirrors store.js's `update()`. Called
  // by every Domain Command (via the injected `repo.setData()` below) and
  // by the adapter-passthrough methods at the bottom of this file; never
  // called directly from Presentation.
  mutate: (updater: (prev: LedgerData) => LedgerData) => void;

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

export const useLedgerStore = create<LedgerState>((set, get) => {
  // The one dependency every Domain Command factory needs — see
  // src/domains/shared/repository.ts. `setData` routes through this
  // store's own `mutate()` so persistence keeps working exactly as it did
  // before the Domain split.
  const repo: Repository = {
    getData: () => {
      const { data } = get();
      if (!data) throw new Error('useLedgerStore: a Command/Query ran before init() resolved.');
      return data;
    },
    setData: next => get().mutate(() => next)
  };

  return {
    data: null,
    loading: true,
    fileStatus: { supported: false, linked: false, name: null, needsReconnect: false, error: null },
    adapter: null,

    init: () => {
      if (!initPromise) {
        initPromise = (async () => {
          const adapter = await getPersistenceAdapter();
          const { data, fileStatus } = await adapter.loadInitial();
          // ensureImportFallbackAccount is the one place every adapter's
          // raw loaded data gets the "import fallback account actually
          // exists" guarantee applied (see its own comment in
          // lib/db/mapping.ts) — deliberately not inside readLedgerData()
          // itself, since WebPersistenceAdapter/CapacitorPersistenceAdapter
          // use that function's raw result to detect a genuinely empty
          // database and bootstrap defaultData() instead.
          set({ data: ensureImportFallbackAccount(data), fileStatus, adapter, loading: false });
        })();
      }
      return initPromise;
    },

    mutate: updater => {
      const { data: previous, adapter } = get();
      if (!previous) return;
      const next = updater(previous);
      set({ data: next });
      adapter?.persistLocal(next, previous);
      adapter?.writeLinkedFile(next).then(status => {
        if (status) set({ fileStatus: status });
      });
    },

    ...createLedgerCommands(repo),
    ...createBudgetingCommands(repo),
    ...createSettingsCommands(repo),

    connectExisting: async () => {
      const { adapter } = get();
      const result = await adapter?.connectExisting();
      if (result)
        set({ data: ensureImportFallbackAccount(result.data), fileStatus: result.fileStatus });
      else if (adapter) set({ fileStatus: adapter.getFileStatus() });
    },

    connectNew: async () => {
      const { adapter } = get();
      const result = await adapter?.connectNew();
      if (result)
        set({ data: ensureImportFallbackAccount(result.data), fileStatus: result.fileStatus });
      else if (adapter) set({ fileStatus: adapter.getFileStatus() });
    },

    reconnect: async () => {
      const { adapter } = get();
      const result = await adapter?.reconnect();
      if (result)
        set({ data: ensureImportFallbackAccount(result.data), fileStatus: result.fileStatus });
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
  };
});

// Exported for tests / the empty-state fallback in App.tsx.
export { defaultData };
