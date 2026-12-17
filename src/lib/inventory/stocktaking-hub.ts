/**
 * Stocktaking hub projections (Annex 01 §5 — الجرد الدوري والمفاجئ).
 * Pure: reads sessions + warehouses, never mutates. Browser-local only.
 */

import { summarizeStocktaking } from "@/lib/stocktaking-store";
import type { StocktakingKind, StocktakingSession, StocktakingStatus } from "@/types/stocktaking";
import type { WarehouseRecord } from "@/types/warehouse";

/** Pipeline stages, in workflow order (applying/failed fold into "approved"). */
export const STOCKTAKING_PIPELINE = ["draft", "in_progress", "counting_completed", "submitted", "approved", "applied"] as const;
export type StocktakingPipelineStage = (typeof STOCKTAKING_PIPELINE)[number];

export type StocktakingRegisterTab = "all" | "open" | "review" | "applied" | "cancelled";

export interface StocktakingHubRow {
  session: StocktakingSession;
  warehouse: WarehouseRecord | undefined;
  summary: ReturnType<typeof summarizeStocktaking>;
  varianceLines: number;
  /** surplusQty − shortageQty. */
  netVariance: number;
  tab: Exclude<StocktakingRegisterTab, "all">;
}

export interface StocktakingWarehouseVariance {
  warehouseId: string;
  warehouse: WarehouseRecord | undefined;
  sessions: number;
  shortageQty: number;
  surplusQty: number;
  varianceLines: number;
}

export interface StocktakingHubReport {
  rows: StocktakingHubRow[];
  totals: {
    sessions: number;
    open: number;
    inProgress: number;
    awaitingApproval: number;
    applied: number;
    cancelled: number;
    varianceLines: number;
    unresolvedVarianceLines: number;
    shortageQty: number;
    surplusQty: number;
    linesCounted: number;
    linesTotal: number;
  };
  pipeline: Record<StocktakingPipelineStage, number>;
  kinds: Record<StocktakingKind, { sessions: number; applied: number; varianceLines: number; lastAt: string | null }>;
  byWarehouse: StocktakingWarehouseVariance[];
}

export function pipelineStage(status: StocktakingStatus): StocktakingPipelineStage | null {
  if (status === "cancelled") return null;
  if (status === "applying" || status === "failed") return "approved";
  return status;
}

export function registerTab(status: StocktakingStatus): Exclude<StocktakingRegisterTab, "all"> {
  if (status === "applied") return "applied";
  if (status === "cancelled") return "cancelled";
  if (status === "submitted" || status === "approved" || status === "applying" || status === "failed") return "review";
  return "open";
}

export function buildStocktakingHub(input: {
  sessions: readonly StocktakingSession[];
  warehouses: readonly WarehouseRecord[];
  /** Inclusive `YYYY-MM-DD` bounds on session `createdAt`; omit for all sessions. */
  period?: { from: string; to: string } | null;
}): StocktakingHubReport {
  const whById = new Map(input.warehouses.map((w) => [w.id, w] as const));
  const inPeriod = (iso: string) => {
    if (!input.period) return true;
    const day = iso.slice(0, 10);
    return day >= input.period.from && day <= input.period.to;
  };

  const rows: StocktakingHubRow[] = input.sessions
    .filter((s) => inPeriod(s.createdAt))
    .map((session) => {
      const summary = summarizeStocktaking(session);
      return {
        session,
        warehouse: whById.get(session.warehouseId),
        summary,
        varianceLines: summary.shortageLines + summary.surplusLines,
        netVariance: summary.surplusQty - summary.shortageQty,
        tab: registerTab(session.status),
      };
    })
    .sort((a, b) => b.session.createdAt.localeCompare(a.session.createdAt));

  const pipeline = Object.fromEntries(STOCKTAKING_PIPELINE.map((s) => [s, 0])) as Record<StocktakingPipelineStage, number>;
  const kinds: StocktakingHubReport["kinds"] = {
    periodic: { sessions: 0, applied: 0, varianceLines: 0, lastAt: null },
    surprise: { sessions: 0, applied: 0, varianceLines: 0, lastAt: null },
  };
  const byWh = new Map<string, StocktakingWarehouseVariance>();
  const totals: StocktakingHubReport["totals"] = {
    sessions: rows.length,
    open: 0,
    inProgress: 0,
    awaitingApproval: 0,
    applied: 0,
    cancelled: 0,
    varianceLines: 0,
    unresolvedVarianceLines: 0,
    shortageQty: 0,
    surplusQty: 0,
    linesCounted: 0,
    linesTotal: 0,
  };

  for (const r of rows) {
    const { session: s, summary } = r;
    const stage = pipelineStage(s.status);
    if (stage) pipeline[stage] += 1;
    if (r.tab === "open") totals.open += 1;
    if (s.status === "in_progress") totals.inProgress += 1;
    if (s.status === "submitted") totals.awaitingApproval += 1;
    if (s.status === "applied") totals.applied += 1;
    if (s.status === "cancelled") {
      totals.cancelled += 1;
      continue; // cancelled counts never feed variance totals
    }
    totals.varianceLines += r.varianceLines;
    if (s.status !== "applied") totals.unresolvedVarianceLines += r.varianceLines;
    totals.shortageQty += summary.shortageQty;
    totals.surplusQty += summary.surplusQty;
    totals.linesCounted += summary.counted;
    totals.linesTotal += summary.total;

    const k = kinds[s.kind];
    k.sessions += 1;
    if (s.status === "applied") k.applied += 1;
    k.varianceLines += r.varianceLines;
    if (!k.lastAt || s.createdAt > k.lastAt) k.lastAt = s.createdAt;

    let w = byWh.get(s.warehouseId);
    if (!w) {
      w = { warehouseId: s.warehouseId, warehouse: r.warehouse, sessions: 0, shortageQty: 0, surplusQty: 0, varianceLines: 0 };
      byWh.set(s.warehouseId, w);
    }
    w.sessions += 1;
    w.shortageQty += summary.shortageQty;
    w.surplusQty += summary.surplusQty;
    w.varianceLines += r.varianceLines;
  }

  return {
    rows,
    totals,
    pipeline,
    kinds,
    byWarehouse: [...byWh.values()].sort(
      (a, b) => b.shortageQty + b.surplusQty - (a.shortageQty + a.surplusQty) || b.sessions - a.sessions,
    ),
  };
}
