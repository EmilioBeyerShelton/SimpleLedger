// Dependency-free CSV parsing for the "Import transactions" feature (see
// src/pages/ImportTransactionsPage.tsx). Handwritten rather than pulling in
// a package — this app's stated philosophy is "simple over fast" at its
// data scale (see classifyAccount.ts's own comment on the same tradeoff),
// and a correct RFC 4180 reader (quoted fields, embedded commas/newlines,
// "" as an escaped quote) is a small, self-contained state machine, not
// something that benefits from a dependency.
export interface ParsedCsv {
  headers: string[];
  /** Data rows only (header row excluded), each already padded/truncated
   * to `headers.length` columns so callers can safely index by column
   * position without a bounds check. */
  rows: string[][];
}

// Comma is by far the most common delimiter, but semicolon-delimited
// exports are the norm for a lot of European bank software — this app
// defaults to "€" as its currency, so it's worth sniffing rather than
// assuming comma. Sniffs from the header line only (whichever candidate
// appears more often outside quotes), same delimiter is then assumed for
// every row.
function sniffDelimiter(headerLine: string): ',' | ';' {
  let commas = 0;
  let semicolons = 0;
  let inQuotes = false;
  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch === ',') commas++;
    else if (!inQuotes && ch === ';') semicolons++;
  }
  return semicolons > commas ? ';' : ',';
}

// Splits `text` into raw records (arrays of field strings) honoring
// quoted fields that may contain the delimiter, newlines, or an escaped
// `""` quote. One pass, character by character — regex-splitting on
// commas/newlines can't handle quoted embedded delimiters correctly.
function tokenize(text: string, delimiter: string): string[][] {
  const records: string[][] = [];
  let field = '';
  let record: string[] = [];
  let inQuotes = false;
  let i = 0;

  function endField() {
    record.push(field);
    field = '';
  }
  function endRecord() {
    endField();
    records.push(record);
    record = [];
  }

  while (i < text.length) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += ch;
      i++;
      continue;
    }

    if (ch === '"' && field === '') {
      inQuotes = true;
      i++;
      continue;
    }
    if (ch === delimiter) {
      endField();
      i++;
      continue;
    }
    if (ch === '\r') {
      i++;
      continue;
    }
    if (ch === '\n') {
      endRecord();
      i++;
      continue;
    }
    field += ch;
    i++;
  }

  // Trailing field/record (files don't always end with a newline).
  if (field !== '' || record.length > 0) endRecord();

  return records;
}

// Parses `text` as CSV, trimming a leading UTF-8 BOM (common in exports
// from Excel/European banking software) and dropping any fully-blank
// trailing lines. Returns `{headers: [], rows: []}` for empty input rather
// than throwing — callers decide how to surface "that file had nothing in
// it" as a user-facing message.
export function parseCsv(text: string): ParsedCsv {
  const cleaned = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const firstLineEnd = cleaned.search(/\r\n|\n|\r/);
  const headerLine = firstLineEnd === -1 ? cleaned : cleaned.slice(0, firstLineEnd);
  if (!headerLine.trim()) return { headers: [], rows: [] };

  const delimiter = sniffDelimiter(headerLine);
  const records = tokenize(cleaned, delimiter).filter(r => !(r.length === 1 && r[0] === ''));
  if (!records.length) return { headers: [], rows: [] };

  const headers = records[0].map(h => h.trim());
  const rows = records.slice(1).map(r => {
    const row = r.slice(0, headers.length);
    while (row.length < headers.length) row.push('');
    return row;
  });

  return { headers, rows };
}
