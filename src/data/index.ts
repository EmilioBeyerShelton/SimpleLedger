// Data Domain public surface. Platform detection + adapter selection is
// the one place that decides "which persistence backend are we on" —
// everything else (business/store/useLedgerStore.ts, the UI) codes against
// the shared PersistenceAdapter interface and never branches on platform
// itself. Also re-exports this layer's data-shape helpers
// (normalize/defaultData/generateDemoData/ensureImportFallbackAccount) so
// Business only ever imports from `@/data`, never reaching into
// `@/data/web`, `@/data/ios`, `@/data/macos`, or `@/data/dataGuards`
// directly (the platform subfolders are an implementation detail of this
// module, same as `@/infrastructure/db`'s internals are of ledgerRepository
// callers).
import { Capacitor } from '@capacitor/core';
import type { PersistenceAdapter, Platform } from './types';

export function detectPlatform(): Platform {
  if (typeof window !== 'undefined' && window.electronLedger) return 'macos';
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios') return 'ios';
  return 'web';
}

let cached: PersistenceAdapter | null = null;

export async function getPersistenceAdapter(): Promise<PersistenceAdapter> {
  if (cached) return cached;
  const platform = detectPlatform();
  if (platform === 'macos') {
    const { ElectronPersistenceAdapter } = await import('./macos/electron');
    cached = new ElectronPersistenceAdapter();
  } else if (platform === 'ios') {
    const { CapacitorPersistenceAdapter } = await import('./ios/capacitor');
    cached = new CapacitorPersistenceAdapter();
  } else {
    const { WebPersistenceAdapter } = await import('./web/web');
    cached = new WebPersistenceAdapter();
  }
  return cached;
}

export type {
  PersistenceAdapter,
  FileLinkStatus,
  Platform,
  LoadResult,
  PersistedLedgerData,
  PersistedAccount,
  PersistedTransaction,
  PersistedTransactionStatus,
  PersistedGroup,
  PersistedSplit,
  PersistedGroupTransaction,
  PersistedSettings
} from './types';
export { normalize, defaultData, DEFAULT_IMPORT_FALLBACK_ACCOUNT_ID } from './normalize';
export { generateDemoData } from './fixtures/demoData';
export { ensureImportFallbackAccount } from './dataGuards';
