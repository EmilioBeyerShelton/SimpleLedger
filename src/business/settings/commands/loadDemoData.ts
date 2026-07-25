// Replaces the whole LedgerData tree with the Data Domain's demo fixture
// (data/fixtures/demoData.ts), run through the same `normalize()` every
// other data source goes through, then mapped into this Domain's own
// `LedgerData` — same as every other value business/store/useLedgerStore.ts
// reads from `@/data` — so the demo set is guaranteed to be shaped exactly
// like anything else that ever reaches the store.
import type { Repository } from '@/business/shared/repository';
import { generateDemoData, normalize } from '@/data';
import { toBusinessLedgerData } from '@/business/shared/mappers';

export function createLoadDemoData(repo: Repository) {
  return function loadDemoData(): void {
    repo.setData(toBusinessLedgerData(normalize(generateDemoData())));
  };
}
