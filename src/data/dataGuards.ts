// Data Domain-level invariants over the *whole* persisted dataset — as
// opposed to infrastructure/db/mapping.ts's row-shape transforms, which
// only ever look at one table at a time. Lives here (not in
// infrastructure/db/) because business/store/useLedgerStore.ts calls
// `ensureImportFallbackAccount` directly on whatever a data/{web,ios,macos}
// adapter just returned, before mapping it into a Business `LedgerData` —
// if this lived in Infrastructure, the Business layer would have to reach
// straight past the Data layer to get it.
import { DEFAULT_IMPORT_FALLBACK_ACCOUNT_ID } from '@/infrastructure/db/mapping';
import type { PersistedLedgerData } from './types';

// Last path segment, title-cased, as a display name for an account this
// module has to conjure up on someone's behalf — see
// ensureImportFallbackAccount below. E.g. "expenses.imported_expense" ->
// "Imported expense".
function titleFromPathSegment(path: string): string {
  const last = path.split('.').pop() || path;
  const words = last.split('_').filter(Boolean);
  if (!words.length) return 'Imported';
  return words.map((w, i) => (i === 0 ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
}

// The CSV-import feature (business/ledger/commands/importTransactions.ts)
// writes real transactions.to/from references to
// settings.importFallbackAccountId, so it has to actually exist as an
// account — every other reader (AccountPicker, balance queries, ...)
// assumes an id it sees on a transaction is also in `accounts`. A brand
// new database gets it from defaultData() in this same data/ layer
// (normalize.ts); this is the equivalent guarantee for every *other* read
// path (a database that predates this feature, restored backups, etc.) —
// called from business/store/useLedgerStore.ts right after every
// adapter.loadInitial()/connectExisting()/connectNew()/reconnect(), and
// (with its own JS copy, see electron/main.cjs) from readLedgerDataFromDb(),
// plus normalize() below for the JSON-backup-restore path, so every read
// path ends up with the same guarantee regardless of which one it went
// through.
export function ensureImportFallbackAccount(data: PersistedLedgerData): PersistedLedgerData {
  const id = data.settings.importFallbackAccountId || DEFAULT_IMPORT_FALLBACK_ACCOUNT_ID;
  if (data.accounts.some(a => a.id === id)) {
    return data.settings.importFallbackAccountId === id
      ? data
      : { ...data, settings: { ...data.settings, importFallbackAccountId: id } };
  }
  return {
    ...data,
    accounts: [...data.accounts, { id, title: titleFromPathSegment(id) }],
    settings: { ...data.settings, importFallbackAccountId: id }
  };
}
