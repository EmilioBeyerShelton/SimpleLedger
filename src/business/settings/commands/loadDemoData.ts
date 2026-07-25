// Replaces the whole LedgerData tree with the Data Domain's demo fixture
// (data/fixtures/demoData.ts), run through the same `normalize()` every
// other data source goes through, then mapped into this Domain's own
// `LedgerData` — same as every other value business/store/useLedgerStore.ts
// reads from `@/data` — so the demo set is guaranteed to be shaped exactly
// like anything else that ever reaches the store. Ignores `current`
// entirely (a full replace, not an edit) but keeps it in the signature so
// every Command in this Domain has the same shape.
import type { LedgerData } from '@/business/shared/models';
import { generateDemoData, normalize } from '@/data';
import { toBusinessLedgerData } from '@/business/shared/mappers';

export function loadDemoData(_current: LedgerData): LedgerData {
  return toBusinessLedgerData(normalize(generateDemoData()));
}
