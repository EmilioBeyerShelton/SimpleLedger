// Generic previous-vs-next row diffing, shared by every table
// writeLedgerData() (ledgerRepository.ts) syncs incrementally. Pure,
// no I/O — easy to unit test independent of any SQL executor.
export interface RowDiff<T> {
  toInsert: T[];
  toUpdate: T[];
  toDelete: T[];
}

export function diffRows<T, K>(
  previous: T[],
  next: T[],
  keyOf: (row: T) => K,
  rowsEqual: (a: T, b: T) => boolean
): RowDiff<T> {
  const prevByKey = new Map(previous.map(r => [keyOf(r), r]));
  const nextByKey = new Map(next.map(r => [keyOf(r), r]));

  const toInsert: T[] = [];
  const toUpdate: T[] = [];
  for (const [key, row] of nextByKey) {
    const prevRow = prevByKey.get(key);
    if (!prevRow) toInsert.push(row);
    else if (!rowsEqual(prevRow, row)) toUpdate.push(row);
  }

  const toDelete: T[] = [];
  for (const [key, row] of prevByKey) {
    if (!nextByKey.has(key)) toDelete.push(row);
  }

  return { toInsert, toUpdate, toDelete };
}

/** Every field in a flat row object compares equal with `===` — true for
 * every row shape in drizzleSchema.ts (ids/strings/numbers/nulls only, no
 * nested objects). */
export function shallowRowEqual<T extends Record<string, unknown>>(a: T, b: T): boolean {
  const keys = Object.keys(a) as (keyof T)[];
  return keys.every(k => a[k] === b[k]);
}

export function groupBy<T, K>(rows: T[], keyOf: (row: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const list = map.get(key);
    if (list) list.push(row);
    else map.set(key, [row]);
  }
  return map;
}
