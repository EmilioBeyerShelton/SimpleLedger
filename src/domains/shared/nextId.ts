// Tiny cross-Domain "shared kernel" (DDD's term for the handful of things
// multiple Domains legitimately need to agree on) — id generation has no
// business meaning of its own, so it doesn't belong to `ledger` or
// `budgeting` specifically, but every Command Handler that creates a new
// Transaction/Group/GroupTransaction needs the same "max existing id + 1"
// scheme. Moved here verbatim from the old lib/utils/ledger.ts.
export function nextId(list: { id: number }[]): number {
  return list.reduce((max, x) => Math.max(max, Number(x.id) || 0), 0) + 1;
}
