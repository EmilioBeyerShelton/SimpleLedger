// Free-text -> typed-value parsing for whatever a bank happened to put in
// a CSV cell (see src/business/ledger/queries/importPreview.ts, the only
// caller). Pure, state-free, no business meaning of its own — same
// category as normalizeAccountId (see accountPath.ts's own comment on
// that split), just for raw CSV cell text instead of account-id text.
//
// Neither of these is exact science: CSV exports vary wildly on currency
// symbols, thousands/decimal separators, and date order, and there's no
// header metadata telling this code which convention a given file uses.
// Both functions bias toward the European convention (comma decimal
// separator, day-before-month dates) as the tie-breaker when a format is
// genuinely ambiguous, matching this app's own "€" default currency —
// but fall back to the unambiguous interpretation whenever the input
// itself disambiguates (e.g. a 3-digit day number, or a lone dot).

// Parses a money string into a signed number, or null if nothing
// number-like could be extracted. Handles a leading/trailing currency
// symbol, thousands separators, a decimal comma OR dot, and parenthesized
// negatives ("(12.50)" — common in accounting exports).
export function parseAmount(raw: string | undefined | null): number | null {
  if (raw == null) return null;
  let s = String(raw).trim();
  if (!s) return null;

  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }

  // Strip everything except digits, separators, and a sign — drops
  // currency symbols/codes/spaces wherever they sit in the string.
  s = s.replace(/[^0-9.,+-]/g, '');
  if (!s) return null;
  if (s.startsWith('-')) negative = true;
  s = s.replace(/^[+-]/, '');
  if (!s) return null;

  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');

  if (lastComma !== -1 && lastDot !== -1) {
    // Both present: whichever comes last is the decimal separator, the
    // other must be a thousands separator (e.g. "1.234,56" vs "1,234.56").
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (lastComma !== -1) {
    // Only a comma: decimal separator if it's the sole comma with 1-2
    // digits after it ("12,50"); otherwise a thousands separator
    // ("1,234" / "1,234,567").
    const trailingDigits = s.length - lastComma - 1;
    const commaCount = (s.match(/,/g) || []).length;
    s = commaCount === 1 && trailingDigits <= 2 ? s.replace(',', '.') : s.replace(/,/g, '');
  }
  // Dot-only (or neither): already valid Number() input as-is.

  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

function isoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(year, month - 1, day);
  // Rolls over an invalid date (e.g. Feb 30) into the next month instead
  // of throwing — checking the round-trip catches that.
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// Parses a date string into an ISO YYYY-MM-DD string, or null if it
// couldn't be understood at all.
export function parseDate(raw: string | undefined | null): string | null {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s) return null;

  // Year-first, unambiguous: "2026-07-25", "2026/07/25".
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return isoDate(Number(m[1]), Number(m[2]), Number(m[3]));

  // Day/month/year with any of the common separators: "25.07.2026",
  // "25/07/2026", "25-07-2026". Ambiguous between day-first and
  // month-first when both parts are <=12 — defaults to day-first (see
  // file comment); unambiguous whenever one part is >12.
  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const year = Number(m[3]);
    if (a > 12 && b <= 12) return isoDate(year, b, a); // must be day/month
    if (b > 12 && a <= 12) return isoDate(year, a, b); // must be month/day
    return isoDate(year, b, a); // ambiguous — assume day-first
  }

  // Last resort: whatever the JS Date constructor's (locale-dependent,
  // but better than nothing) built-in parsing makes of it — covers things
  // like "Jul 25, 2026" or "25 Jul 2026".
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    return isoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }

  return null;
}

export interface GuessedColumnMapping {
  title: number | null;
  amount: number | null;
  date: number | null;
  toAccount: number | null;
}

// Best-effort autofill for ImportTransactionsPage's column-mapping step —
// scans header text for a recognizable keyword per field, in priority
// order, first match wins. Never guaranteed right (a "Description" column
// could just as easily be a memo nobody wants as the title), which is
// exactly why the mapping step exists for the user to confirm/correct
// before anything gets classified or imported.
const HEADER_KEYWORDS = {
  title: [
    'title',
    'description',
    'memo',
    'payee',
    'merchant',
    'name',
    'purpose',
    'verwendungszweck'
  ],
  amount: ['amount', 'value', 'sum', 'betrag'],
  date: ['date', 'datum'],
  toAccount: ['category', 'account', 'konto', 'kategorie']
} as const;

function findColumn(headers: string[], keywords: readonly string[]): number | null {
  const lower = headers.map(h => h.toLowerCase());
  for (const keyword of keywords) {
    const idx = lower.findIndex(h => h.includes(keyword));
    if (idx !== -1) return idx;
  }
  return null;
}

export function guessColumnMapping(headers: string[]): GuessedColumnMapping {
  return {
    title: findColumn(headers, HEADER_KEYWORDS.title),
    amount: findColumn(headers, HEADER_KEYWORDS.amount),
    date: findColumn(headers, HEADER_KEYWORDS.date),
    toAccount: findColumn(headers, HEADER_KEYWORDS.toAccount)
  };
}
