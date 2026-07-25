// Pure query — no repository dependency. `reporting` has no Commands at
// all (see ARCHITECTURE_GUIDELINES.md's Domain list). ReportPage already
// holds `data.transactions`/`data.accounts`, so they're passed straight
// in. Color assignment (palette arrays) stays in Presentation on purpose
// — which color a slice gets is a display concern, not a business fact.
import type { Account, Transaction } from '@/business/shared/models';

function truncatePath(id: string, depth: number): string {
  const parts = String(id).split('.');
  return parts.slice(0, Math.max(1, Math.min(depth, parts.length))).join('.');
}

function labelFor(id: string, accounts: Account[]): string {
  const acc = accounts.find(a => a.id === id);
  if (acc) return acc.title;
  const last = String(id).split('.').pop() || id;
  return last.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function computeMaxDepth(filtered: Transaction[], mode: 'from' | 'to'): number {
  let max = 1;
  filtered.forEach(t => {
    const counterpart = mode === 'from' ? t.to : t.from;
    max = Math.max(max, String(counterpart).split('.').length);
  });
  return max;
}

interface GroupedTotal {
  label: string;
  value: number;
}

function computeGroupedTotals(
  filtered: Transaction[],
  mode: 'from' | 'to',
  effectiveDepth: number
): GroupedTotal[] {
  const totals: Record<string, number> = {};
  filtered.forEach(t => {
    const counterpart = mode === 'from' ? t.to : t.from;
    const key = truncatePath(counterpart, effectiveDepth);
    totals[key] = (totals[key] || 0) + t.amount;
  });
  return Object.entries(totals)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

export interface SankeyNode {
  id: string;
  label: string;
  column: number;
}
export interface SankeyLink {
  source: string;
  target: string;
  value: number;
}

function buildSankeyData(
  filtered: Transaction[],
  accountId: string,
  mode: 'from' | 'to',
  accounts: Account[]
): { nodes: SankeyNode[]; links: SankeyLink[] } {
  const linkTotals = new Map<string, number>();
  const nodeIds = new Set<string>([accountId]);

  filtered.forEach(t => {
    const counterpart = mode === 'from' ? t.to : t.from;
    const parts = String(counterpart).split('.');
    const levels = parts.map((_, i) => parts.slice(0, i + 1).join('.'));
    const chain = mode === 'from' ? [accountId, ...levels] : [...levels, accountId];
    chain.forEach(id => nodeIds.add(id));
    for (let i = 0; i < chain.length - 1; i++) {
      const key = chain[i] + '→' + chain[i + 1];
      linkTotals.set(key, (linkTotals.get(key) || 0) + t.amount);
    }
  });

  function depthOf(id: string) {
    return String(id).split('.').length;
  }
  const otherDepths = [...nodeIds].filter(id => id !== accountId).map(depthOf);
  const maxOtherDepth = otherDepths.length ? Math.max(...otherDepths) : 0;

  const nodes: SankeyNode[] = [...nodeIds].map(id => {
    const column =
      id === accountId
        ? mode === 'from'
          ? 0
          : maxOtherDepth
        : mode === 'from'
          ? depthOf(id)
          : depthOf(id) - 1;
    return { id, label: labelFor(id, accounts), column };
  });

  const links: SankeyLink[] = [...linkTotals.entries()].map(([key, value]) => {
    const [source, target] = key.split('→');
    return { source, target, value };
  });

  return { nodes, links };
}

export interface GetReportSummaryParams {
  transactions: Transaction[];
  accounts: Account[];
  accountId: string;
  mode: 'from' | 'to';
  dateFrom: string;
  dateTo: string;
  /** Requested grouping depth for the pie view — clamped to `maxDepth`;
   * the clamped value comes back as `effectiveDepth`. */
  depth: number;
}

export interface ReportSummary {
  filteredCount: number;
  total: number;
  maxDepth: number;
  effectiveDepth: number;
  grouped: GroupedTotal[];
  sankey: { nodes: SankeyNode[]; links: SankeyLink[] };
}

export function getReportSummary(params: GetReportSummaryParams): ReportSummary {
  const { transactions, accounts, accountId, mode, dateFrom, dateTo, depth } = params;

  const filtered = transactions.filter(t => {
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
  const sankey = buildSankeyData(filtered, accountId, mode, accounts);

  return { filteredCount: filtered.length, total, maxDepth, effectiveDepth, grouped, sankey };
}
