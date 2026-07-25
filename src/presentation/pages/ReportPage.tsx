// Port of js/components/ReportView.js — account picker, date range, depth
// slider, pie/sankey chart toggle. Filtering/grouping/sankey-layout math
// now lives in the `reporting` Domain (src/business/reporting) behind the
// get-report-summary Query — this page only assigns display colors to the
// grouped totals it gets back (see reportBuilder.ts's header comment on
// why color stays a Presentation concern).
import { useState } from 'react';
import { useLedgerStore } from '@/business/store/useLedgerStore';
import { formatAmount } from '@/infrastructure/utils/format';
import { getReportSummary } from '@/business/reporting';
import { AccountPicker } from '@/presentation/components/AccountPicker';
import { PieChart, type PieSlice } from '@/presentation/components/PieChart';
import { SankeyChart } from '@/presentation/components/SankeyChart';
import { Input } from '@/presentation/components/ui/input';
import { Button } from '@/presentation/components/ui/button';
import { Slider } from '@/presentation/components/ui/slider';
import { Checkbox } from '@/presentation/components/ui/checkbox';

const PALETTE = [
  '#2f5d50',
  '#c98a1f',
  '#7a4fa3',
  '#2f7f8f',
  '#a3452f',
  '#4f7a2f',
  '#a34f8a',
  '#5f5f5f',
  '#2f5da3',
  '#8a6b2f'
];

export default function ReportPage() {
  const data = useLedgerStore(s => s.data)!;
  const defaultId = data.settings.defaultAccountId;

  const [accountId, setAccountId] = useState<string>(defaultId || data.accounts[0]?.id || '');
  const [mode, setMode] = useState<'from' | 'to'>('from');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [depth, setDepth] = useState(2);
  const [chartType, setChartType] = useState<'pie' | 'sankey'>('pie');

  const summary = getReportSummary({
    transactions: data.transactions,
    accounts: data.accounts,
    accountId,
    mode,
    dateFrom,
    dateTo,
    depth
  });
  const { maxDepth, effectiveDepth, grouped, total, sankey: sankeyData, filteredCount } = summary;

  const slices: PieSlice[] = grouped.map((g, i) => ({ ...g, color: PALETTE[i % PALETTE.length] }));
  const accountTitle = data.accounts.find(a => a.id === accountId)?.title || accountId || '—';

  if (data.accounts.length === 0) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <h2 className="text-xl font-semibold">Report</h2>
        <p className="text-sm text-muted-foreground">Add an account first — the Accounts tab.</p>
      </div>
    );
  }

  return (
    // Same fixed-header/scrolling-body split as TransactionsPage (see its
    // file comment / ARCHITECTURE.md "Routing") — filters/controls stay
    // put, only the chart area (which can get tall, especially Sankey)
    // scrolls.
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-col gap-4 p-4 pb-3">
        <h2 className="text-xl font-semibold">Report</h2>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Account</span>
            <AccountPicker
              accounts={data.accounts}
              value={accountId}
              onChange={setAccountId}
              placeholder="Type or pick an account"
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={mode === 'to'} onCheckedChange={c => setMode(c ? 'to' : 'from')} />
            Show transactions going to this account instead
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">From date</span>
              <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">To date</span>
              <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
            </div>
          </div>

          {chartType === 'pie' && (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">
                Group by depth — {effectiveDepth} of {maxDepth}
              </span>
              <Slider
                min={1}
                max={Math.max(maxDepth, 1)}
                step={1}
                value={[effectiveDepth]}
                disabled={maxDepth <= 1}
                onValueChange={v => setDepth(v[0])}
              />
            </div>
          )}
        </div>

        <p className="text-sm text-muted-foreground">
          {filteredCount} expense{filteredCount === 1 ? '' : 's'} {mode === 'from' ? 'from' : 'to'}{' '}
          <b className="text-foreground">{accountTitle}</b>
          {(dateFrom || dateTo) && (
            <>
              {' '}
              between {dateFrom || '…'} and {dateTo || '…'}
            </>
          )}{' '}
          — total {formatAmount(total, data.settings.mainCurrency)}
        </p>

        <div className="flex gap-2">
          <Button
            variant={chartType === 'pie' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setChartType('pie')}
          >
            Pie
          </Button>
          <Button
            variant={chartType === 'sankey' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setChartType('sankey')}
          >
            Sankey (full depth)
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {chartType === 'pie' ? (
          slices.length === 0 ? (
            <p className="text-sm text-muted-foreground">No matching expenses.</p>
          ) : (
            <PieChart slices={slices} currency={data.settings.mainCurrency} />
          )
        ) : (
          <SankeyChart
            nodes={sankeyData.nodes}
            links={sankeyData.links}
            currency={data.settings.mainCurrency}
          />
        )}
      </div>
    </div>
  );
}
