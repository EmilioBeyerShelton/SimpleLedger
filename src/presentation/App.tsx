// Root shell — replaces the original js/app.js. Boots the store (which
// selects and initializes the right persistence adapter for the current
// platform), then renders TopBar + the routed page + BottomNav.
//
// Plain `flex-col` here, deliberately not `md:flex-col-reverse` (which an
// earlier version of this file used to make BottomNav *look* like it sat
// at the top on desktop): in a column-reverse container, the main axis's
// "start" edge — where `order-first` items get pinned — is the *bottom*
// of the screen, not the top. That combination was why the nav bar
// rendered at the bottom on desktop instead of the top. TopBar now owns
// desktop navigation outright (see TopBar.tsx) and BottomNav hides itself
// on desktop instead, so there's no ordering trick to get right here.
import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Toaster } from 'sonner';
import { useLedgerStore } from '@/business/store/useLedgerStore';
import { TopBar } from '@/presentation/components/layout/TopBar';
import { BottomNav } from '@/presentation/components/layout/BottomNav';
import { DataOnboardingPrompts } from '@/presentation/components/DataOnboardingPrompts';

export default function App() {
  const loading = useLedgerStore(s => s.loading);
  const data = useLedgerStore(s => s.data);
  const init = useLedgerStore(s => s.init);
  const initError = useLedgerStore(s => s.initError);
  const storagePersistent = useLedgerStore(s => s.storagePersistent);
  // Plain component state, not routed through the ledger data pipeline:
  // this is transient UI state (like any other dismissed-banner flag), not
  // ledger data, so rule 6 (persistence code belongs in src/data/, never
  // called directly from Presentation) doesn't call for it to be saved at
  // all — there's no localStorage/indexedDB call here to be in the wrong
  // layer. And even if this were threaded through a Command/the store, it
  // would land in the same SQLite store this banner is warning isn't
  // durable right now, so it would reset on reload regardless. Resetting
  // per session is correct either way, not a shortcut around rule 6.
  const [storageWarningDismissed, setStorageWarningDismissed] = useState(false);

  useEffect(() => {
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // loadInitial() failing outright (not even the web adapter's in-memory
  // fallback could open) — see useLedgerStore.ts's init() comment. Distinct
  // from the storagePersistent warning below, which is a degraded-but-usable
  // state, not a hard failure.
  if (initError) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-2 px-6 text-center">
        <p className="text-sm font-medium">Couldn't start up local storage</p>
        <p className="text-sm text-muted-foreground">{initError}</p>
        <p className="text-xs text-muted-foreground">
          Try reloading the page, or a different browser, if this keeps happening.
        </p>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col">
      {!storagePersistent && !storageWarningDismissed && (
        <div className="flex items-center gap-3 bg-amber-500/15 px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
          <span className="flex-1">
            This browser doesn't support persistent local storage right now (common in Safari
            Private Browsing, older browser versions, or non-HTTPS pages) — changes made this
            session won't be saved once you close or reload this tab.
          </span>
          <button
            className="shrink-0 font-medium underline"
            onClick={() => setStorageWarningDismissed(true)}
          >
            Dismiss
          </button>
        </div>
      )}
      <TopBar />
      {/* pb-20 (+ safe-area) reserves space for BottomNav, which is
          `fixed` (see its file comment) and so no longer takes up room in
          this flex layout on its own — without this, content's last few
          rows would sit underneath it. Not needed at md: and up, where
          BottomNav hides itself entirely. */}
      <main className="no-scrollbar flex-1 overflow-y-auto pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
        {/* `flex h-full flex-col`, not just a plain block wrapper: it lets
            a page (like TransactionsPage) opt into filling this exact
            height and managing its own internal scroll region — e.g. a
            fixed header above a scrolling list — instead of always
            relying on `main`'s own scroll for the whole page. Pages that
            don't need that just render at their natural content height as
            before; any overflow still bubbles up to `main`'s
            `overflow-y-auto` exactly like today, since a `flex` parent
            with `overflow: visible` (the default) doesn't clip its
            children. */}
        <div className="mx-auto flex h-full max-w-3xl flex-col">
          <Outlet />
        </div>
      </main>
      <BottomNav />
      <DataOnboardingPrompts />
      <Toaster position="top-center" richColors />
    </div>
  );
}
