// Replaces the whole LedgerData tree with the Data Domain's demo fixture
// (src/lib/db/fixtures/demoData.ts), run through the same `normalize()`
// every other data source goes through (Infrastructure/persistence layer)
// so the demo set is guaranteed to be shaped exactly like anything else
// that ever reaches the store.
import type { Repository } from '@/domains/shared/repository';
import { generateDemoData } from '@/lib/db/fixtures/demoData';
import { normalize } from '@/lib/persistence/normalize';

export function createLoadDemoData(repo: Repository) {
  return function loadDemoData(): void {
    repo.setData(normalize(generateDemoData()));
  };
}
