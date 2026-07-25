// Business Domain Models for `ledger`, re-exported from the shared Model
// definitions (business/shared/models.ts) — `LedgerData`/`Account`/... span
// every Domain, not just this one, so the fields live there; this file is
// just `ledger`'s own public name for the slice it cares about. See
// business/shared/mappers.ts for how these are derived from the Data
// Domain's `Persisted*` types (business/shared/models.ts's own comment
// explains why they're separate declarations, not aliases, of those).
export type {
  Account,
  Transaction,
  TransactionFormPayload,
  AccountFormPayload
} from '@/business/shared/models';
