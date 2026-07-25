// "Import transactions" — a 3-step wizard: (1) pick which account a CSV
// statement is for and upload the file; (2) map its columns to
// title/amount/date/to-account; (3) review the parsed+classified rows
// (see @/business/ledger's buildImportPreview) and confirm. Reached only
// from a link on SettingsPage for now — see that file's "Import
// transactions" card.
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLedgerStore } from '@/business/store/useLedgerStore';
import { parseCsv, type ParsedCsv } from '@/infrastructure/utils/csv';
import { guessColumnMapping } from '@/infrastructure/utils/importParsing';
import { accountName, formatAmount, formatDate } from '@/infrastructure/utils/format';
import {
  buildImportPreview,
  type ImportColumnMapping,
  type ImportPreviewRow,
  type ImportTransactionInput
} from '@/business/ledger';
import { DEFAULT_IMPORT_FALLBACK_ACCOUNT_ID } from '@/business/ledger';
import { AccountPicker } from '@/presentation/components/AccountPicker';
import { Button } from '@/presentation/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/presentation/components/ui/card';
import { Checkbox } from '@/presentation/components/ui/checkbox';
import { Badge } from '@/presentation/components/ui/badge';
import { Label } from '@/presentation/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/presentation/components/ui/select';
import { toast } from 'sonner';
import { ChevronLeft, Upload } from 'lucide-react';

const NONE = '__none';
type Step = 1 | 2 | 3;

export default function ImportTransactionsPage() {
  const navigate = useNavigate();
  const data = useLedgerStore(s => s.data)!;
  const importTransactions = useLedgerStore(s => s.importTransactions);

  const [step, setStep] = useState<Step>(1);
  const [error, setError] = useState('');

  // Step 1
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    data.settings.defaultAccountId
  );
  const [fileName, setFileName] = useState('');
  const [csv, setCsv] = useState<ParsedCsv | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Step 2 — column indexes into csv.rows; -1 means "not chosen yet".
  const [titleCol, setTitleCol] = useState<number | null>(null);
  const [amountCol, setAmountCol] = useState<number | null>(null);
  const [dateCol, setDateCol] = useState<number | null>(null);
  const [toAccountCol, setToAccountCol] = useState<number | null>(null);

  // Step 3
  const [checked, setChecked] = useState<Set<number>>(new Set());
  // rowIndex -> account id the user picked to override the
  // classified/mapped/fallback account with.
  const [overrides, setOverrides] = useState<Record<number, string>>({});
  const [editingRow, setEditingRow] = useState<number | null>(null);
  const [importing, setImporting] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const text = await file.text();
      const parsed = parseCsv(text);
      if (!parsed.headers.length) {
        setError('Could not find any columns in that file — is it a CSV?');
        return;
      }
      setCsv(parsed);
      setFileName(file.name);
      const guess = guessColumnMapping(parsed.headers);
      setTitleCol(guess.title);
      setAmountCol(guess.amount);
      setDateCol(guess.date);
      setToAccountCol(guess.toAccount);
    } catch (err: any) {
      setError('Could not read that file: ' + (err?.message || 'unknown error'));
    }
  }

  function goToMapping() {
    if (!selectedAccountId) {
      setError('Choose which account this file is for.');
      return;
    }
    if (!csv) {
      setError('Choose a CSV file to import.');
      return;
    }
    setError('');
    setStep(2);
  }

  const mapping: ImportColumnMapping | null =
    csv && titleCol != null && amountCol != null && dateCol != null
      ? { title: titleCol, amount: amountCol, date: dateCol, toAccount: toAccountCol }
      : null;

  const previewRows: ImportPreviewRow[] = useMemo(() => {
    if (!csv || !mapping || !selectedAccountId) return [];
    return buildImportPreview({
      rows: csv.rows,
      mapping,
      selectedAccountId,
      accounts: data.accounts,
      transactions: data.transactions,
      importFallbackAccountId:
        data.settings.importFallbackAccountId || DEFAULT_IMPORT_FALLBACK_ACCOUNT_ID
    });
  }, [
    csv,
    mapping,
    selectedAccountId,
    data.accounts,
    data.transactions,
    data.settings.importFallbackAccountId
  ]);

  function goToPreview() {
    if (!mapping) {
      setError('Map at least Title, Amount, and Date to a column.');
      return;
    }
    setError('');
    setChecked(new Set(previewRows.filter(r => r.valid).map(r => r.rowIndex)));
    setOverrides({});
    setEditingRow(null);
    setStep(3);
  }

  function toggleRow(rowIndex: number) {
    setChecked(prev => {
      const next = new Set(prev);
      if (next.has(rowIndex)) next.delete(rowIndex);
      else next.add(rowIndex);
      return next;
    });
  }

  function toggleAll(rows: ImportPreviewRow[]) {
    const validRows = rows.filter(r => r.valid);
    const allChecked = validRows.every(r => checked.has(r.rowIndex));
    setChecked(allChecked ? new Set() : new Set(validRows.map(r => r.rowIndex)));
  }

  // Applies a per-row account override on top of the direction-aware
  // from/to buildImportPreview already computed — replaces whichever side
  // isn't the selected account, so overriding never flips a row from an
  // expense to income or vice versa.
  function finalizeRow(row: ImportPreviewRow): ImportTransactionInput {
    const override = overrides[row.rowIndex];
    let from = row.from;
    let to = row.to;
    if (override) {
      if (from === selectedAccountId) to = override;
      else from = override;
    }
    return {
      title: row.title,
      amount: row.amount!,
      date: row.date!,
      from,
      to,
      flagged: row.flagged
    };
  }

  function handleImport() {
    const rows = previewRows.filter(r => r.valid && checked.has(r.rowIndex)).map(finalizeRow);
    if (!rows.length) {
      toast('No rows selected to import.');
      return;
    }
    setImporting(true);
    const result = importTransactions(rows);
    setImporting(false);
    const flaggedCount = rows.filter(r => r.flagged).length;
    toast(
      `Imported ${result.imported} transaction${result.imported === 1 ? '' : 's'}` +
        (flaggedCount
          ? ` — ${flaggedCount} flagged as possible duplicate${flaggedCount === 1 ? '' : 's'}.`
          : '.')
    );
    navigate('/');
  }

  const validCount = previewRows.filter(r => r.valid).length;
  const invalidCount = previewRows.length - validCount;
  const checkedCount = previewRows.filter(r => r.valid && checked.has(r.rowIndex)).length;
  const flaggedCheckedCount = previewRows.filter(
    r => r.valid && checked.has(r.rowIndex) && r.flagged
  ).length;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 p-4 pb-3">
        {step > 1 && (
          <Button
            variant="ghost"
            size="icon"
            className="-ml-2 shrink-0"
            onClick={() => {
              setError('');
              setStep(prev => (prev - 1) as Step);
            }}
            aria-label="Back"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
        )}
        <div>
          <h2 className="text-xl font-semibold">Import transactions</h2>
          <p className="text-xs text-muted-foreground">Step {step} of 3</p>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Choose account and file</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label>This file is a statement for</Label>
                <AccountPicker
                  accounts={data.accounts}
                  value={selectedAccountId}
                  onChange={setSelectedAccountId}
                  placeholder="Type or pick an account"
                />
                <p className="text-xs text-muted-foreground">
                  Every row's other account is worked out automatically — negative amounts leave
                  this account, positive amounts arrive into it.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <Label>CSV file</Label>
                <Button
                  type="button"
                  variant="outline"
                  className="justify-start"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  {fileName || 'Choose a .csv file…'}
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={handleFile}
                />
                {csv && (
                  <p className="text-xs text-muted-foreground">
                    {csv.rows.length} row{csv.rows.length === 1 ? '' : 's'} found,{' '}
                    {csv.headers.length} column{csv.headers.length === 1 ? '' : 's'}.
                  </p>
                )}
              </div>

              {error && <p className="text-sm text-destructive">{error}</p>}

              <Button onClick={goToMapping}>Continue</Button>
            </CardContent>
          </Card>
        )}

        {step === 2 && csv && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Map columns</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <ColumnSelect
                label="Title"
                headers={csv.headers}
                value={titleCol}
                onChange={setTitleCol}
              />
              <ColumnSelect
                label="Amount"
                headers={csv.headers}
                value={amountCol}
                onChange={setAmountCol}
              />
              <ColumnSelect
                label="Date"
                headers={csv.headers}
                value={dateCol}
                onChange={setDateCol}
              />
              <div className="flex flex-col gap-1.5">
                <ColumnSelect
                  label="To account (optional)"
                  headers={csv.headers}
                  value={toAccountCol}
                  onChange={setToAccountCol}
                  allowNone
                />
                <p className="text-xs text-muted-foreground">
                  Leave unset to have each row's account guessed from its title, matched against
                  your existing accounts, with an unrecognized title falling back to the account set
                  in Settings.
                </p>
              </div>

              {csv.rows.length > 0 && (
                <div className="flex flex-col gap-1.5 rounded-md border p-3 text-xs">
                  <span className="font-medium text-muted-foreground">Preview of first row</span>
                  {csv.headers.map((h, i) => (
                    <div key={i} className="flex justify-between gap-2">
                      <span className="truncate text-muted-foreground">
                        {h || `Column ${i + 1}`}
                      </span>
                      <span className="truncate text-right">{csv.rows[0][i]}</span>
                    </div>
                  ))}
                </div>
              )}

              {error && <p className="text-sm text-destructive">{error}</p>}

              <Button onClick={goToPreview}>Continue to preview</Button>
            </CardContent>
          </Card>
        )}

        {step === 3 && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                {checkedCount} of {validCount} selected
                {invalidCount > 0 && ` · ${invalidCount} skipped (couldn't parse)`}
              </span>
              <Button variant="ghost" size="sm" onClick={() => toggleAll(previewRows)}>
                {validCount > 0 &&
                previewRows.filter(r => r.valid).every(r => checked.has(r.rowIndex))
                  ? 'Deselect all'
                  : 'Select all'}
              </Button>
            </div>

            <div className="overflow-auto rounded-lg border">
              {previewRows.map(row => (
                <PreviewRow
                  key={row.rowIndex}
                  row={row}
                  accounts={data.accounts}
                  currency={data.settings.mainCurrency}
                  selectedAccountId={selectedAccountId!}
                  isChecked={checked.has(row.rowIndex)}
                  overrideId={overrides[row.rowIndex]}
                  isEditing={editingRow === row.rowIndex}
                  onToggle={() => toggleRow(row.rowIndex)}
                  onStartEdit={() => setEditingRow(row.rowIndex)}
                  onOverride={id => {
                    setOverrides(prev => ({ ...prev, [row.rowIndex]: id }));
                    setEditingRow(null);
                  }}
                />
              ))}
              {previewRows.length === 0 && (
                <p className="p-4 text-center text-sm text-muted-foreground">No rows to show.</p>
              )}
            </div>

            <Button onClick={handleImport} disabled={checkedCount === 0 || importing}>
              Import {checkedCount} transaction{checkedCount === 1 ? '' : 's'}
              {flaggedCheckedCount > 0 ? ` (${flaggedCheckedCount} flagged)` : ''}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

interface ColumnSelectProps {
  label: string;
  headers: string[];
  value: number | null;
  onChange: (index: number | null) => void;
  allowNone?: boolean;
}

function ColumnSelect({ label, headers, value, onChange, allowNone }: ColumnSelectProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <Select
        value={value == null ? NONE : String(value)}
        onValueChange={v => onChange(v === NONE ? null : Number(v))}
      >
        <SelectTrigger>
          <SelectValue placeholder="Choose a column" />
        </SelectTrigger>
        <SelectContent>
          {allowNone && <SelectItem value={NONE}>None</SelectItem>}
          {headers.map((h, i) => (
            <SelectItem key={i} value={String(i)}>
              {h || `Column ${i + 1}`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

interface PreviewRowProps {
  row: ImportPreviewRow;
  accounts: { id: string; title: string }[];
  currency: string;
  selectedAccountId: string;
  isChecked: boolean;
  overrideId: string | undefined;
  isEditing: boolean;
  onToggle: () => void;
  onStartEdit: () => void;
  onOverride: (id: string) => void;
}

function PreviewRow({
  row,
  accounts,
  currency,
  selectedAccountId,
  isChecked,
  overrideId,
  isEditing,
  onToggle,
  onStartEdit,
  onOverride
}: PreviewRowProps) {
  const counterpartyId = overrideId ?? (row.from === selectedAccountId ? row.to : row.from);

  return (
    <div className="flex flex-col gap-2 border-b p-3 last:border-b-0">
      <div className="flex items-start gap-3">
        <Checkbox
          checked={isChecked}
          disabled={!row.valid}
          onCheckedChange={onToggle}
          className="mt-0.5"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-medium">{row.title || '(no title)'}</span>
            <span className="shrink-0 font-medium tabular-nums">
              {row.amount != null ? formatAmount(row.amount, currency) : '—'}
            </span>
          </div>
          <div className="truncate text-xs text-muted-foreground">
            {row.date ? formatDate(row.date) : 'Unrecognized date'} ·{' '}
            {accountName(accounts, row.from)} → {accountName(accounts, row.to)}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {!row.valid && <Badge variant="outline">Couldn't parse — skipped</Badge>}
            {row.flagged && <Badge variant="destructive">Possible duplicate</Badge>}
            {row.valid && row.toAccountSource !== 'mapped' && (
              <span className="text-[11px] text-muted-foreground">
                {row.toAccountSource === 'classified' ? 'guessed from title' : 'fallback account'}
              </span>
            )}
            {row.valid && (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                onClick={onStartEdit}
              >
                Change account
              </Button>
            )}
          </div>
          {isEditing && (
            <div className="mt-2">
              <AccountPicker
                accounts={accounts}
                value={counterpartyId}
                onChange={onOverride}
                placeholder="Type or pick an account"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
