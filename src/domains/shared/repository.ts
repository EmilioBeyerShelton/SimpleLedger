// The one dependency a Command factory ever needs injected — see
// ARCHITECTURE_GUIDELINES.md ("Commands, Queries, and dependency
// injection"). Because the whole LedgerData tree is always resident in
// memory and writes are full-replace (rule #10 in .claude/CLAUDE.md),
// "the repository" is just a read/write pair over that in-memory tree,
// not something that issues its own SQL — actual persistence still
// happens exactly where it always has, inside useLedgerStore's mutate().
import type { LedgerData } from '@/types/ledger';

export interface Repository {
  getData(): LedgerData;
  setData(next: LedgerData): void;
}
