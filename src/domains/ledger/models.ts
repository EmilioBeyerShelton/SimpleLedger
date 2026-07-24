// Business Domain Models for `ledger`. Re-exported rather than redefined:
// per .claude/CLAUDE.md rule #2 ("One data shape, everywhere"), LedgerData
// is deliberately the *only* shape for this data across every layer and
// every platform boundary (JSON over Electron IPC, .sqlite3 backups, the
// Zustand store). The source pattern usually has a Mapper translate a Data
// Domain Entity into a distinct Business Domain Model — this app already
// has that Mapper (src/lib/db/mapping.ts), but it maps SQL rows straight
// into this same LedgerData shape rather than into an intermediate
// "database entity" object, so there's no second Model type to define here
// without violating rule #2. If a Domain ever needs a shape that diverges
// from the persisted one, it belongs here as a genuinely new type — don't
// bend LedgerData/Account/Transaction to fit it.
export type {
  Account,
  Transaction,
  TransactionFormPayload,
  AccountFormPayload
} from '@/types/ledger';
