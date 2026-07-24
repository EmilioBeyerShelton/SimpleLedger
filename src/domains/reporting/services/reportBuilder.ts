// Business Domain Services for `reporting` — the account-path truncation,
// pie-style grouping, and sankey node/link layout math that used to live
// inline in ReportPage.tsx. `reporting` is query-only (see
// ARCHITECTURE_GUIDELINES.md's Domain list) — it never mutates
// `LedgerData`, only derives summaries from it. Color assignment (the
// PALETTE arrays) stays in Presentation on purpose: which color a slice
// gets is a display concern, not a business fact.
import type { Account, Transaction } from '@/types/ledger';

export function truncatePath(id: string, depth: number): string {
  const parts = String(id).split('.');
  return parts.slice(0, Math.max(1, Math.min(depth, parts.length))).join('.');
}

export function labelFor(id: string, accounts: Account[]): string {
  const acc = accounts.find(a => a.id === id);
  if (acc) return acc.title;
  const last = String(id).split('.').pop() || id;
  return last.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export function computeMaxDepth(filtered: Transaction[], mode: 'from' | 'to'): number {
  let max = 1;
  filtered.forEach(t => {
    const counterpart = mode === 'from' ? t.to : t.from;
    max = Math.max(max, String(counterpart).split('.').length);
  });
  return max;
}

export interface GroupedTotal {
  label: string;
  value: number;
}

export function computeGroupedTotals(filtered: Transaction[], mode: 'from' | 'to', effectiveDepth: number): GroupedTotal[] {
  const totals: Record<string, number> = {};
  filtered.forEach(t => {
    const counterpart = mode === 'from' ? t.to : t.from;
    const key = truncatePath(counterpart, effectiveDepth);
    totals[key] = (totals[key] || 0) + t.amount;
  });
  return Object.entries(totals).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

export interface SankeyNode { id: string; label: string; column: number }
export interface SankeyLink { source: string; target: string; value: number }

export function buildSankeyData(filtered: Transaction[], accountId: string, mode: 'from' | 'to', accounts: Account[]): { nodes: SankeyNode[]; links: SankeyLink[] } {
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

  function depthOf(id: string) { return String(id).split('.').length; }
  const otherDepths = [...nodeIds].filter(id => id !== accountId).map(depthOf);
  const maxOtherDepth = otherDepths.length ? Math.max(...otherDepths) : 0;

  const nodes: SankeyNode[] = [...nodeIds].map(id => {
    const column = id === accountId ? (mode === 'from' ? 0 : maxOtherDepth) : (mode === 'from' ? depthOf(id) : depthOf(id) - 1);
    return { id, label: labelFor(id, accounts), column };
  });

  const links: SankeyLink[] = [...linkTotals.entries()].map(([key, value]) => {
    const [source, target] = key.split('→');
    return { source, target, value };
  });

  return { nodes, links };
}
