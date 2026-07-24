// Public surface of the `reporting` Domain — query-only, no factory (no
// Command needs a Repository injected because there are no Commands).
export { getReportSummary } from './queries/reportSummary';
export type {
  GetReportSummaryParams,
  ReportSummary,
  SankeyNode,
  SankeyLink
} from './queries/reportSummary';
