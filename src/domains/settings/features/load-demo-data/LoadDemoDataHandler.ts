// Replaces the whole LedgerData tree with the Data Domain's demo fixture
// (src/lib/db/fixtures/demoData.ts), run through the same `normalize()`
// every other data source goes through (Infrastructure/persistence layer
// — see lib/persistence/normalize.ts) so the demo set is guaranteed to be
// shaped exactly like anything else that ever reaches the store.
import type { CommandOutcome } from '@/domains/shared/cqrs';
import type { LedgerData } from '@/types/ledger';
import { generateDemoData } from '@/lib/db/fixtures/demoData';
import { normalize } from '@/lib/persistence/normalize';
import type { LoadDemoDataCommand } from './LoadDemoDataCommand';

export function loadDemoDataHandler(_data: LedgerData, _command: LoadDemoDataCommand): CommandOutcome<void> {
  return { data: normalize(generateDemoData()), result: undefined };
}
