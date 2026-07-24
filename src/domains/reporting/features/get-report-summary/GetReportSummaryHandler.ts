import type { LedgerData } from '@/types/ledger';
import { buildSankeyData, computeGroupedTotals, computeMaxDepth } from '../../services/reportBuilder';
import type { GetReportSummaryQuery, ReportSummary } from './GetReportSummaryQuery';

export function getReportSummaryHandler(data: LedgerData, query: GetReportSummaryQuery): ReportSummary {
  const { accountId, mode, dateFrom, dateTo, depth } = query;

  const filtered = data.transactions.filter(t => {
    const matchesAccount = mode === 'from' ? t.from === accountId : t.to === accountId;
    if (!matchesAccount) return false;
    if (dateFrom && t.date < dateFrom) return false;
    if (dateTo && t.date > dateTo) return false;
    return true;
  });

  const maxDepth = computeMaxDepth(filtered, mode);
  const effectiveDepth = Math.min(depth, maxDepth);
  const grouped = computeGroupedTotals(filtered, mode, effectiveDepth);
  const total = grouped.reduce((s, g) => s + g.value, 0);
  const sankey = buildSankeyData(filtered, accountId, mode, data.accounts);

  return { filteredCount: filtered.length, total, maxDepth, effectiveDepth, grouped, sankey };
}
