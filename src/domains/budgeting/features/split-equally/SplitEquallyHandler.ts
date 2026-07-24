// This Query needs no repository state at all (it splits whatever
// amount/members Presentation already has in hand while a user interacts
// with TransactionForm's split editor) — it's only routed through the bus
// rather than imported directly so the split formula stays exclusively
// owned by the `budgeting` Domain, matching how splitEqually is treated as
// business logic (see splitService.ts's header comment / rule #3).
import type { LedgerData } from '@/types/ledger';
import type { Split } from '@/types/ledger';
import { splitEqually } from '../../services/splitService';
import type { SplitEquallyQuery } from './SplitEquallyQuery';

export function splitEquallyHandler(_data: LedgerData, query: SplitEquallyQuery): Split[] {
  return splitEqually(query.amount, query.members);
}
