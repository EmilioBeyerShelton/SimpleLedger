// The single source of truth for app state. Replaces the original
// js/store.js `useStore()` hook + the mutation helpers that lived in
// js/app.js — both are folded into one Zustand store so every
// page/component can select just the slice it needs instead of drilling
// props through a tree.
//
// Business logic lives in `src/business/` (see ARCHITECTURE_GUIDELINES.md),
// not here. Every Command is a plain function — `(current: LedgerData,
// params) => LedgerData` (or a Result type for the two that can fail) —
// with no injected dependency: this store just reads its own `data`,
// calls the Command, and `set()`s whatever comes back. There is no
// `Repository` interface and no per-Domain factory anymore — an earlier
// version of this file used dependency injection to give Commands
// get/set access without importing Zustand directly, but since this store
// already *is* the one and only place Commands are ever invoked from,
// that indirection bought nothing a plain function call didn't already
// give for free. See ARCHITECTURE_GUIDELINES.md's "Commands, Queries, and
// how they're wired up" for the full reasoning and "History" for what
// this replaced.
//
// Persistence is delegated entirely to a PersistenceAdapter (web / iOS /
// macOS — see `@/data`). This store doesn't know or care which platform
// it's running on. It's also the *only* file in the Business Domain
// allowed to import from `@/data` — every value it reads from a
// `PersistenceAdapter` is a Data Domain `PersistedLedgerData`, converted
// via `business/shared/mappers.ts`'s `toBusinessLedgerData()` before ever
// reaching `set()`; every value handed back to the adapter goes through
// the reverse `toPersistedLedgerData()` first. See
// ARCHITECTURE_GUIDELINES.md's "Layer-owned types and the mapper chain".
//
// Persistence itself is automatic, via `useLedgerStore.subscribe()` at
// the bottom of this file — not something every action has to remember to
// trigger. See that subscriber's own comment for what "automatic" costs
// (it fires on every `data` change, including the initial load, not just
// edits) and why that trade-off is fine here.
import { create } from 'zustand';
import type {
  LedgerData,
  TransactionFormPayload,
  AccountFormPayload
} from '@/business/shared/models';
import * as ledger from '@/business/ledger';
import * as budgeting from '@/business/budgeting';
import * as settings from '@/business/settings';
import {
  getPersistenceAdapter,
  ensureImportFallbackAccount,
  normalize,
  defaultData as defaultPersistedData
} from '@/data';
import type { PersistenceAdapter, FileLinkStatus } from '@/data';
import { toBusinessLedgerData, toPersistedLedgerData } from '../shared/mappers';

interface LedgerState {
  data: LedgerData | null;
  loading: boolean;
  fileStatus: FileLinkStatus;
  adapter: PersistenceAdapter | null;
  /** False once init() has confirmed the always-on local store won't
   * survive a reload (see PersistenceAdapter.isStoragePersistent() — on
   * web this happens when the browser lacks working OPFS support and the
   * adapter fell back to an in-memory database for the session). */
  storagePersistent: boolean;
  /** Set if init() itself failed outright (couldn't open *any* store, not
   * even the in-memory fallback) — distinct from storagePersistent, which
   * is about durability, not availability. */
  initError: string | null;

  init: () => Promise<void>;

  addTransaction: (payload: TransactionFormPayload) => void;
  updateTransaction: (params: ledger.UpdateTransactionParams) => void;
  deleteTransaction: (id: number) => void;
  saveAccount: (payload: AccountFormPayload) => { ok: boolean; error?: string };
  deleteAccount: (id: string) => { ok: boolean; reason?: string };
  importTransactions: (rows: ledger.ImportTransactionInput[]) => { imported: number };

  addGroup: (params: budgeting.AddGroupParams) => void;
  updateGroupBudget: (params: budgeting.UpdateGroupBudgetParams) => void;
  deleteGroup: (id: number) => void;

  setDefaultAccount: (id: string | null) => void;
  loadDemoData: () => void;
  clearData: () => void;
  dismissWelcome: () => void;
  keepDemoData: () => void;
  setMainCurrency: (currency: string) => void;
  setBaseAssetAccount: (id: string | null) => void;
  recordAccountChipSelection: (accountId: string) => void;
  setImportFallbackAccount: (id: string) => void;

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
  // The only thing every action needs: apply the Command's result to
  // state. Not exposed on `LedgerState` — it's a closure-local helper, not
  // a store method, since Presentation has no legitimate reason to call it
  // directly (it would bypass the Command that's supposed to compute
  // `next` in the first place).
  function applyUpdate(next: LedgerData) {
    set({ data: next });
  }

  return {
    data: null,
    loading: true,
    fileStatus: { supported: false, linked: false, name: null, needsReconnect: false, error: null },
    adapter: null,
    storagePersistent: true,
    initError: null,

    init: () => {
      if (!initPromise) {
        initPromise = (async () => {
          try {
            const adapter = await getPersistenceAdapter();
            const { data, fileStatus } = await adapter.loadInitial();
            // ensureImportFallbackAccount is the one place every adapter's
            // raw loaded data gets the "import fallback account actually
            // exists" guarantee applied (see its own comment in
            // data/dataGuards.ts) — deliberately not inside readLedgerData()
            // itself, since WebPersistenceAdapter/CapacitorPersistenceAdapter
            // use that function's raw result to detect a genuinely empty
            // database and bootstrap defaultData() instead. Applied here, on
            // the Data Domain's own `PersistedLedgerData`, *before*
            // `toBusinessLedgerData` converts it into this store's `LedgerData`
            // — Business only ever sees the already-guaranteed-valid shape.
            const businessData = toBusinessLedgerData(ensureImportFallbackAccount(data));
            set({
              data: businessData,
              fileStatus,
              adapter,
              loading: false,
              storagePersistent: adapter.isStoragePersistent()
            });
          } catch (err: any) {
            // Belt-and-suspenders: WebPersistenceAdapter already falls back
            // to an in-memory database rather than letting loadInitial()
            // reject (see webSqlite.worker.ts), so this shouldn't normally
            // fire even on browsers missing OPFS support. But leaving it
            // uncaught turned any failure here into an unhandled promise
            // rejection with the app stuck on the loading screen forever —
            // this is the difference between that and a message the user
            // can actually see.
            console.error('Failed to initialize storage', err);
            // Queries that fail inside readLedgerData() surface here as a
            // drizzle-orm DrizzleQueryError, whose own .message is just
            // "Failed query: <sql>\nparams: <params>" — the actually useful
            // detail (why the query failed: no such table, disk I/O error,
            // etc.) is on .cause. Prefer that when present so the message
            // shown is diagnosable instead of a repeat of the SQL text.
            const cause = err?.cause;
            const message =
              (cause && (cause.message || String(cause))) ||
              err?.message ||
              'Could not start up local storage.';
            set({ loading: false, initError: message });
          }
        })();
      }
      return initPromise;
    },

    addTransaction: payload => applyUpdate(ledger.addTransaction(get().data!, payload)),
    updateTransaction: params => applyUpdate(ledger.updateTransaction(get().data!, params)),
    deleteTransaction: id => applyUpdate(ledger.deleteTransaction(get().data!, id)),

    saveAccount: payload => {
      const result = ledger.saveAccount(get().data!, payload);
      if (result.ok) applyUpdate(result.data);
      return result.ok ? { ok: true } : { ok: false, error: result.error };
    },

    deleteAccount: id => {
      const result = ledger.deleteAccount(get().data!, id);
      if (result.ok) applyUpdate(result.data);
      return result.ok ? { ok: true } : { ok: false, reason: result.reason };
    },

    importTransactions: rows => {
      const result = ledger.importTransactions(get().data!, rows);
      if (result.imported > 0) applyUpdate(result.data);
      return { imported: result.imported };
    },

    addGroup: params => applyUpdate(budgeting.addGroup(get().data!, params)),
    updateGroupBudget: params => applyUpdate(budgeting.updateGroupBudget(get().data!, params)),
    deleteGroup: id => applyUpdate(budgeting.deleteGroup(get().data!, id)),

    setDefaultAccount: id => applyUpdate(settings.setDefaultAccount(get().data!, id)),
    loadDemoData: () => applyUpdate(settings.loadDemoData(get().data!)),
    clearData: () => applyUpdate(settings.clearData(get().data!)),
    dismissWelcome: () => applyUpdate(settings.dismissWelcome(get().data!)),
    keepDemoData: () => applyUpdate(settings.keepDemoData(get().data!)),
    setMainCurrency: currency => applyUpdate(settings.setMainCurrency(get().data!, currency)),
    setBaseAssetAccount: id => applyUpdate(settings.setBaseAssetAccount(get().data!, id)),
    recordAccountChipSelection: accountId =>
      applyUpdate(settings.recordAccountChipSelection(get().data!, accountId)),
    setImportFallbackAccount: id => applyUpdate(settings.setImportFallbackAccount(get().data!, id)),

    connectExisting: async () => {
      const { adapter } = get();
      const result = await adapter?.connectExisting();
      if (result)
        set({
          data: toBusinessLedgerData(ensureImportFallbackAccount(result.data)),
          fileStatus: result.fileStatus
        });
      else if (adapter) set({ fileStatus: adapter.getFileStatus() });
    },

    connectNew: async () => {
      const { adapter } = get();
      const result = await adapter?.connectNew();
      if (result)
        set({
          data: toBusinessLedgerData(ensureImportFallbackAccount(result.data)),
          fileStatus: result.fileStatus
        });
      else if (adapter) set({ fileStatus: adapter.getFileStatus() });
    },

    reconnect: async () => {
      const { adapter } = get();
      const result = await adapter?.reconnect();
      if (result)
        set({
          data: toBusinessLedgerData(ensureImportFallbackAccount(result.data)),
          fileStatus: result.fileStatus
        });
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
      await adapter.downloadBackup(toPersistedLedgerData(data));
    },

    uploadBackup: async file => {
      const { adapter } = get();
      if (!adapter) return { ok: false, error: 'No storage adapter available.' };
      try {
        const parsed = normalize(await adapter.uploadBackup(file));
        applyUpdate(toBusinessLedgerData(parsed));
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err.message || 'Could not read that file.' };
      }
    }
  };
});

// Automatic persistence. This is what replaces the old Repository-driven
// `mutate()` as the single "you can't forget to persist a change" choke
// point — instead of every Command's result being funneled through a
// custom `setData` that happened to also persist, this is Zustand's own
// `subscribe()`, reacting to *any* change to `data` regardless of which
// action caused it.
//
// Trade-off worth being explicit about: `subscribe` can't tell "this is an
// edit from a Command" apart from "this is a fresh load from init()/
// connectExisting()/connectNew()/reconnect()" the way the old code's
// explicit mutate()-only-from-Commands design could. So this fires once
// extra, harmlessly, right after `init()`'s very first load — persisting
// data back that was just read from that same local store a moment
// earlier. Concretely: `previous` is `undefined` on that first fire (see
// `prevState.data` below), which per rule #10 falls back to a full
// wipe-then-reinsert of every table — a redundant write of unchanged data,
// once, at every app launch. For a personal-finance-scale dataset this is
// imperceptible, and it's a better trade than reintroducing a "was this
// set() call a real edit?" flag just to special-case it away — see
// ARCHITECTURE_GUIDELINES.md's "Commands, Queries, and how they're wired
// up" for the full reasoning.
useLedgerStore.subscribe((state, prevState) => {
  if (!state.data || !state.adapter || state.data === prevState.data) return;
  const persistedNext = toPersistedLedgerData(state.data);
  const persistedPrevious = prevState.data ? toPersistedLedgerData(prevState.data) : undefined;
  state.adapter.persistLocal(persistedNext, persistedPrevious);
  state.adapter.writeLinkedFile(persistedNext).then(status => {
    if (status) useLedgerStore.setState({ fileStatus: status });
  });
});

// Exported for tests / the empty-state fallback in App.tsx. Business's own
// default, mapped from the Data Domain's `defaultData()` the same way
// `init()` maps everything else it reads from `@/data`.
export function defaultData(): LedgerData {
  return toBusinessLedgerData(defaultPersistedData());
}
