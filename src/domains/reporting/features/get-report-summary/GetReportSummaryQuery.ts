import type { Query } from '@/domains/shared/cqrs';
import type { GroupedTotal, SankeyLink, SankeyNode } from '../../services/reportBuilder';

export const GET_REPORT_SUMMARY = 'reporting/getReportSummary' as const;

export interface ReportSummary {
  filteredCount: number;
  total: number;
  maxDepth: number;
  effectiveDepth: number;
  /** Sorted desc, no color — Presentation assigns a palette color per
   * slice when rendering (see ReportPage.tsx). */
  grouped: GroupedTotal[];
  sankey: { nodes: SankeyNode[]; links: SankeyLink[] };
}

export interface GetReportSummaryQuery extends Query<ReportSummary> {
  type: typeof GET_REPORT_SUMMARY;
  accountId: string;
  mode: 'from' | 'to';
  dateFrom: string;
  dateTo: string;
  /** Requested grouping depth for the pie view — the Handler clamps this
   * to `maxDepth` and returns the clamped value as `effectiveDepth`. */
  depth: number;
}

export function getReportSummaryQuery(params: Omit<GetReportSummaryQuery, 'type'>): GetReportSummaryQuery {
  return { type: GET_REPORT_SUMMARY, ...params };
}
