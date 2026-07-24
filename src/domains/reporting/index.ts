// Public surface of the `reporting` Domain — query-only, no CommandHandlers
// (see ARCHITECTURE_GUIDELINES.md's Domain list: "Query-only; no
// CommandHandlers expected").
import type { CommandHandlerRegistry, QueryHandlerRegistry } from '@/domains/shared/cqrs';

import { GET_REPORT_SUMMARY } from './features/get-report-summary/GetReportSummaryQuery';
import { getReportSummaryHandler } from './features/get-report-summary/GetReportSummaryHandler';

export const commandHandlers: CommandHandlerRegistry = {};

export const queryHandlers: QueryHandlerRegistry = {
  [GET_REPORT_SUMMARY]: getReportSummaryHandler
};

export { getReportSummaryQuery } from './features/get-report-summary/GetReportSummaryQuery';
export type { ReportSummary } from './features/get-report-summary/GetReportSummaryQuery';
export type { SankeyNode, SankeyLink } from './services/reportBuilder';
