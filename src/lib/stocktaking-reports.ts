/**
 * Stocktaking dashboard KPIs + inventory report projections.
 * Reuses stocktaking-store + inventory ledger — no second stock engine.
 */

import type { DateRangeValue } from "@/lib/date-range";
import { isoDateString } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import {
  listStockMovements,
  type StockMovement,
} from "@/lib/inventory-stock-store";
import {
  buildDashboardStocktakingKpis,
  buildLineReconciliationBreakdown,
  countUniquePostedStocktakingAdjustments,
  listPostedStocktakingMovements,
  type StocktakingOpsKpis,
} from "@/lib/stocktaking-integration";
import { effectivePhysicalQty } from "@/lib/stocktaking-reconcile";
import {
  listStocktakingSessions,
  summarizeStocktaking,
} from "@/lib/stocktaking-store";
import {
  itemDetailsHref,
  stocktakingDetailsHref,
  warehouseDetailsHref,
} from "@/lib/record-routes";
import type { Locale } from "@/types/i18n";
import type {
  StocktakingKind,
  StocktakingLineApplyStatus,
  StocktakingSession,
  StocktakingStatus,
} from "@/types/stocktaking";

export type { StocktakingOpsKpis };
export { buildDashboardStocktakingKpis, countUniquePostedStocktakingAdjustments };

export type StocktakingVarianceFilter =
  | "all"
  | "positive"
  | "negative"
  | "zero"
  | "any";

export type StocktakingPostingFilter =
  | "all"
  | "pending"
  | "applied"
  | "skipped"
  | "failed";

export type StocktakingReportView =
  | "summary"
  | "variance"
  | "warehouse"
  | "item-history"
  | "adjustments";

export interface StocktakingReportFilters {
  period?: DateRangeValue;
  warehouseId?: string;
  kind?: StocktakingKind | "";
  status?: StocktakingStatus | "";
  itemId?: string;
  itemQuery?: string;
  varianceType?: StocktakingVarianceFilter;
  postingStatus?: StocktakingPostingFilter;
}

function dayOf(iso: string): string {
  return iso.slice(0, 10);
}

export function sessionInPeriod(
  session: StocktakingSession,
  period?: DateRangeValue,
): boolean {
  if (!period?.start || !period?.end) return true;
  return isoDateInRange(dayOf(session.createdAt), period);
}

export function filterStocktakingSessions(
  sessions: readonly StocktakingSession[],
  filters: StocktakingReportFilters = {},
): StocktakingSession[] {
  const q = filters.itemQuery?.trim().toLowerCase() ?? "";
  return sessions.filter((s) => {
    if (!sessionInPeriod(s, filters.period)) return false;
    if (filters.warehouseId && s.warehouseId !== filters.warehouseId) {
      return false;
    }
    if (filters.kind && s.kind !== filters.kind) return false;
    if (filters.status && s.status !== filters.status) return false;
    if (filters.itemId) {
      if (!s.lines.some((l) => l.itemId === filters.itemId)) return false;
    }
    if (q) {
      const hit = s.lines.some(
        (l) =>
          l.itemCode.toLowerCase().includes(q) ||
          l.nameEn.toLowerCase().includes(q) ||
          l.nameAr.includes(filters.itemQuery!.trim()) ||
          l.itemId.toLowerCase().includes(q),
      );
      if (!hit && !s.number.toLowerCase().includes(q)) return false;
    }
    return true;
  });
}

/** Period-aware wrapper over the shared dashboard KPI aggregator. */
export function buildStocktakingKpisForPeriod(
  sessions: readonly StocktakingSession[] = listStocktakingSessions(),
  period?: DateRangeValue,
): StocktakingOpsKpis {
  if (!period?.start || !period?.end) {
    return buildDashboardStocktakingKpis(sessions);
  }
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  return buildDashboardStocktakingKpis(sessions, {
    createdFrom: from,
    createdTo: to,
  });
}

export function stocktakingDirectoryHref(params?: {
  status?: StocktakingStatus | "";
  kind?: StocktakingKind | "";
  warehouseId?: string;
  variance?: "unresolved" | "";
}): string {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  if (params?.kind) sp.set("kind", params.kind);
  if (params?.warehouseId) sp.set("warehouse", params.warehouseId);
  if (params?.variance) sp.set("variance", params.variance);
  const q = sp.toString();
  return q ? `/stocktaking?${q}` : "/stocktaking";
}

export function inventoryStocktakingReportHref(params?: {
  view?: StocktakingReportView;
  warehouseId?: string;
  status?: StocktakingStatus | "";
  kind?: StocktakingKind | "";
  variance?: StocktakingVarianceFilter;
  posting?: StocktakingPostingFilter;
}): string {
  const sp = new URLSearchParams();
  sp.set("tab", "stocktaking");
  if (params?.view) sp.set("view", params.view);
  if (params?.warehouseId) sp.set("warehouse", params.warehouseId);
  if (params?.status) sp.set("status", params.status);
  if (params?.kind) sp.set("kind", params.kind);
  if (params?.variance && params.variance !== "all") {
    sp.set("variance", params.variance);
  }
  if (params?.posting && params.posting !== "all") {
    sp.set("posting", params.posting);
  }
  return `/reports/inventory?${sp.toString()}`;
}

// ─── Report A: Summary ───────────────────────────────────────────────────────

export interface StocktakingSummaryReport {
  totalSessions: number;
  byStatus: Record<StocktakingStatus, number>;
  periodicSessions: number;
  surpriseSessions: number;
  totalCountedItems: number;
  matchingItems: number;
  varianceItems: number;
  postedAdjustments: number;
}

const EMPTY_STATUS: Record<StocktakingStatus, number> = {
  draft: 0,
  in_progress: 0,
  counting_completed: 0,
  submitted: 0,
  approved: 0,
  applying: 0,
  applied: 0,
  cancelled: 0,
  failed: 0,
};

export function buildStocktakingSummaryReport(
  sessions: readonly StocktakingSession[] = listStocktakingSessions(),
  filters: StocktakingReportFilters = {},
): StocktakingSummaryReport {
  const scoped = filterStocktakingSessions(sessions, filters);
  const byStatus = { ...EMPTY_STATUS };
  let periodicSessions = 0;
  let surpriseSessions = 0;
  let totalCountedItems = 0;
  let matchingItems = 0;
  let varianceItems = 0;

  for (const s of scoped) {
    byStatus[s.status] += 1;
    if (s.kind === "periodic") periodicSessions += 1;
    else surpriseSessions += 1;
    const sum = summarizeStocktaking(s);
    totalCountedItems += sum.counted;
    matchingItems += sum.matching;
    varianceItems += sum.shortageLines + sum.surplusLines;
  }

  return {
    totalSessions: scoped.length,
    byStatus,
    periodicSessions,
    surpriseSessions,
    totalCountedItems,
    matchingItems,
    varianceItems,
    postedAdjustments: countUniquePostedStocktakingAdjustments(
      new Set(scoped.map((s) => s.id)),
    ),
  };
}

// ─── Report B: Variance ──────────────────────────────────────────────────────

export interface StocktakingVarianceReportRow {
  key: string;
  sessionId: string;
  sessionNumber: string;
  warehouseId: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  snapshotQty: number | null;
  postSnapshotMovementCount: number;
  postSnapshotNetQty: number | null;
  expectedCurrentQty: number | null;
  physicalQty: number | null;
  finalAdjustmentQty: number | null;
  reviewStatus: string;
  postingStatus: StocktakingLineApplyStatus;
  sessionHref: string;
  itemHref: string | null;
  warehouseHref: string;
  reconBlocked: boolean;
}

function lineMatchesVarianceFilter(
  variance: number | null,
  filter: StocktakingVarianceFilter = "all",
): boolean {
  if (filter === "all") return true;
  if (variance == null) return false;
  if (filter === "any") return variance !== 0;
  if (filter === "positive") return variance > 0;
  if (filter === "negative") return variance < 0;
  if (filter === "zero") return variance === 0;
  return true;
}

function lineMatchesPostingFilter(
  status: StocktakingLineApplyStatus,
  filter: StocktakingPostingFilter = "all",
): boolean {
  if (filter === "all") return true;
  return status === filter;
}

export function buildStocktakingVarianceReport(
  sessions: readonly StocktakingSession[] = listStocktakingSessions(),
  filters: StocktakingReportFilters = {},
): StocktakingVarianceReportRow[] {
  const scoped = filterStocktakingSessions(sessions, filters);
  const rows: StocktakingVarianceReportRow[] = [];

  for (const session of scoped) {
    for (const line of session.lines) {
      if (filters.itemId && line.itemId !== filters.itemId) continue;
      if (
        filters.itemQuery?.trim() &&
        !(
          line.itemCode
            .toLowerCase()
            .includes(filters.itemQuery.trim().toLowerCase()) ||
          line.nameEn
            .toLowerCase()
            .includes(filters.itemQuery.trim().toLowerCase()) ||
          line.nameAr.includes(filters.itemQuery.trim())
        )
      ) {
        continue;
      }
      if (!lineMatchesVarianceFilter(line.variance, filters.varianceType)) {
        continue;
      }
      if (!lineMatchesPostingFilter(line.applyStatus, filters.postingStatus)) {
        continue;
      }

      const br = buildLineReconciliationBreakdown(session, line);
      rows.push({
        key: `${session.id}:${line.id}`,
        sessionId: session.id,
        sessionNumber: session.number,
        warehouseId: session.warehouseId,
        itemId: line.itemId,
        itemCode: line.itemCode,
        nameEn: line.nameEn,
        nameAr: line.nameAr,
        snapshotQty: br.snapshotQty,
        postSnapshotMovementCount: br.movementRows.length,
        postSnapshotNetQty: br.recon?.netMovementQty ?? null,
        expectedCurrentQty: br.expectedLiveQty,
        physicalQty: br.physicalQty,
        finalAdjustmentQty: br.finalAdjustmentQty,
        reviewStatus: line.countStatus,
        postingStatus: line.applyStatus,
        sessionHref: stocktakingDetailsHref(session.id),
        itemHref: itemDetailsHref(line.itemCode),
        warehouseHref: warehouseDetailsHref(session.warehouseId, {
          tab: "stocktaking",
        }),
        reconBlocked: Boolean(br.recon && !br.recon.ok),
      });
    }
  }

  return rows;
}

// ─── Report C: Warehouse ─────────────────────────────────────────────────────

export interface StocktakingWarehouseReportRow {
  key: string;
  warehouseId: string;
  sessionCount: number;
  countedItems: number;
  unresolvedVariances: number;
  postedAdjustments: number;
  lastStocktakingAt: string | null;
  href: string;
}

export function buildStocktakingWarehouseReport(
  sessions: readonly StocktakingSession[] = listStocktakingSessions(),
  filters: StocktakingReportFilters = {},
  warehouseIds: readonly string[] = [],
): StocktakingWarehouseReportRow[] {
  const scoped = filterStocktakingSessions(sessions, filters);
  const ids =
    warehouseIds.length > 0
      ? warehouseIds
      : [...new Set(scoped.map((s) => s.warehouseId))];

  return ids
    .filter((id) => !filters.warehouseId || id === filters.warehouseId)
    .map((warehouseId) => {
      const whSessions = scoped.filter((s) => s.warehouseId === warehouseId);
      let countedItems = 0;
      let unresolvedVariances = 0;
      let lastAt: string | null = null;
      for (const s of whSessions) {
        const sum = summarizeStocktaking(s);
        countedItems += sum.counted;
        if (s.status !== "applied" && s.status !== "cancelled") {
          unresolvedVariances += sum.shortageLines + sum.surplusLines;
        }
        const stamp = s.appliedAt ?? s.createdAt;
        if (!lastAt || stamp > lastAt) lastAt = stamp;
      }
      return {
        key: warehouseId,
        warehouseId,
        sessionCount: whSessions.length,
        countedItems,
        unresolvedVariances,
        postedAdjustments: countUniquePostedStocktakingAdjustments(
          new Set(whSessions.map((s) => s.id)),
        ),
        lastStocktakingAt: lastAt,
        href: warehouseDetailsHref(warehouseId, { tab: "stocktaking" }),
      };
    })
    .filter((r) => r.sessionCount > 0 || Boolean(filters.warehouseId))
    .sort((a, b) => b.sessionCount - a.sessionCount);
}

// ─── Report D: Item history ──────────────────────────────────────────────────

export interface StocktakingItemHistoryRow {
  key: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  warehouseId: string;
  sessionId: string;
  sessionNumber: string;
  stocktakingAt: string;
  snapshotQty: number | null;
  physicalQty: number | null;
  variance: number | null;
  finalPostedAdjustment: number | null;
  sessionHref: string;
  itemHref: string | null;
  warehouseHref: string;
}

export function buildStocktakingItemHistoryReport(
  sessions: readonly StocktakingSession[] = listStocktakingSessions(),
  filters: StocktakingReportFilters = {},
): StocktakingItemHistoryRow[] {
  const scoped = filterStocktakingSessions(sessions, filters);
  const rows: StocktakingItemHistoryRow[] = [];

  for (const session of scoped) {
    for (const line of session.lines) {
      if (filters.itemId && line.itemId !== filters.itemId) continue;
      if (
        filters.itemQuery?.trim() &&
        !(
          line.itemCode
            .toLowerCase()
            .includes(filters.itemQuery.trim().toLowerCase()) ||
          line.nameEn
            .toLowerCase()
            .includes(filters.itemQuery.trim().toLowerCase()) ||
          line.nameAr.includes(filters.itemQuery.trim())
        )
      ) {
        continue;
      }
      if (!lineMatchesVarianceFilter(line.variance, filters.varianceType)) {
        continue;
      }
      if (!lineMatchesPostingFilter(line.applyStatus, filters.postingStatus)) {
        continue;
      }

      let finalPosted: number | null = null;
      if (line.applyStatus === "applied" && line.applyMovementId) {
        const m = listStockMovements().find(
          (x) => x.id === line.applyMovementId,
        );
        if (m) {
          const signed = signedAdjustmentQty(m);
          finalPosted = signed;
        }
      }

      const at =
        line.countedAt ??
        session.appliedAt ??
        session.submittedAt ??
        session.createdAt;

      rows.push({
        key: `${session.id}:${line.id}`,
        itemId: line.itemId,
        itemCode: line.itemCode,
        nameEn: line.nameEn,
        nameAr: line.nameAr,
        warehouseId: session.warehouseId,
        sessionId: session.id,
        sessionNumber: session.number,
        stocktakingAt: at,
        snapshotQty: line.systemQty,
        physicalQty: effectivePhysicalQty(line),
        variance: line.variance,
        finalPostedAdjustment: finalPosted,
        sessionHref: stocktakingDetailsHref(session.id),
        itemHref: itemDetailsHref(line.itemCode),
        warehouseHref: warehouseDetailsHref(session.warehouseId, {
          tab: "stocktaking",
        }),
      });
    }
  }

  return rows.sort((a, b) => b.stocktakingAt.localeCompare(a.stocktakingAt));
}

function signedAdjustmentQty(m: StockMovement): number | null {
  if (m.referenceType === "stocktaking") {
    const fromReason = /diff=([+-]?\d+(?:\.\d+)?)/.exec(m.reason ?? "");
    if (fromReason) return Number(fromReason[1]);
  }
  if (m.referenceType === "adjust-up") return m.qty;
  if (m.referenceType === "adjust-down") return -m.qty;
  return null;
}

// ─── Report E: Adjustment history ────────────────────────────────────────────

export interface StocktakingAdjustmentHistoryRow {
  key: string;
  sessionId: string;
  sessionNumber: string;
  lineId: string;
  movementId: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  warehouseId: string;
  adjustmentQty: number | null;
  postingDate: string;
  postingStatus: "posted";
  sessionHref: string;
  movementHref: string;
  itemHref: string | null;
}

export function buildStocktakingAdjustmentHistoryReport(
  sessions: readonly StocktakingSession[] = listStocktakingSessions(),
  filters: StocktakingReportFilters = {},
): StocktakingAdjustmentHistoryRow[] {
  const scoped = filterStocktakingSessions(sessions, filters);
  const byId = new Map(scoped.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const rows: StocktakingAdjustmentHistoryRow[] = [];

  for (const m of listPostedStocktakingMovements()) {
    const key = m.operationId || m.id;
    if (seen.has(key)) continue;
    seen.add(key);

    if (!m.referenceId || !byId.has(m.referenceId)) continue;
    const session = byId.get(m.referenceId)!;
    if (filters.warehouseId && session.warehouseId !== filters.warehouseId) {
      continue;
    }
    if (filters.period && !isoDateInRange(dayOf(m.createdAt), filters.period)) {
      continue;
    }

    const line =
      session.lines.find((l) => l.id === m.referenceLineId) ??
      session.lines.find((l) => l.itemId === m.itemId);

    if (filters.itemId && (line?.itemId ?? m.itemId) !== filters.itemId) {
      continue;
    }
    if (filters.postingStatus && filters.postingStatus !== "all") {
      if (filters.postingStatus !== "applied") continue;
    }

    const itemCode = line?.itemCode ?? m.itemId;
    rows.push({
      key,
      sessionId: session.id,
      sessionNumber: session.number,
      lineId: line?.id ?? m.referenceLineId ?? "",
      movementId: m.id,
      itemId: line?.itemId ?? m.itemId,
      itemCode,
      nameEn: line?.nameEn ?? itemCode,
      nameAr: line?.nameAr ?? itemCode,
      warehouseId: session.warehouseId,
      adjustmentQty: signedAdjustmentQty(m),
      postingDate: m.createdAt,
      postingStatus: "posted",
      sessionHref: stocktakingDetailsHref(session.id),
      movementHref: `/stock-movements?m=${encodeURIComponent(m.id)}`,
      itemHref: line ? itemDetailsHref(line.itemCode) : null,
    });
  }

  return rows.sort((a, b) => b.postingDate.localeCompare(a.postingDate));
}

// ─── CSV exports ─────────────────────────────────────────────────────────────

function esc(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function bom(locale: Locale): string {
  return locale === "ar" ? "\uFEFF" : "";
}

export function exportStocktakingSummaryCsv(
  report: StocktakingSummaryReport,
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? ["المقياس", "القيمة"]
      : ["Metric", "Value"];
  const lines = [
    headers.join(","),
    ["totalSessions", report.totalSessions].join(","),
    ["periodicSessions", report.periodicSessions].join(","),
    ["surpriseSessions", report.surpriseSessions].join(","),
    ["totalCountedItems", report.totalCountedItems].join(","),
    ["matchingItems", report.matchingItems].join(","),
    ["varianceItems", report.varianceItems].join(","),
    ["postedAdjustments", report.postedAdjustments].join(","),
    ...Object.entries(report.byStatus).map(
      ([status, n]) => `status.${status},${n}`,
    ),
  ];
  return `${bom(locale)}${lines.join("\n")}\n`;
}

export function exportStocktakingVarianceReportCsv(
  rows: readonly StocktakingVarianceReportRow[],
  locale: Locale,
  warehouseName: (id: string) => string,
): string {
  const headers = [
    "sessionNumber",
    "warehouse",
    "itemCode",
    "itemName",
    "snapshotQty",
    "postSnapshotMovements",
    "postSnapshotNet",
    "expectedCurrent",
    "physicalQty",
    "finalAdjustment",
    "reviewStatus",
    "postingStatus",
    "reconBlocked",
  ];
  const body = rows.map((r) =>
    [
      r.sessionNumber,
      warehouseName(r.warehouseId),
      r.itemCode,
      locale === "ar" ? r.nameAr : r.nameEn,
      r.snapshotQty ?? "",
      r.postSnapshotMovementCount,
      r.postSnapshotNetQty ?? "",
      r.expectedCurrentQty ?? "",
      r.physicalQty ?? "",
      r.finalAdjustmentQty ?? "",
      r.reviewStatus,
      r.postingStatus,
      r.reconBlocked ? "yes" : "no",
    ]
      .map((c) => esc(String(c)))
      .join(","),
  );
  return `${bom(locale)}${headers.join(",")}\n${body.join("\n")}\n`;
}

export function exportStocktakingWarehouseReportCsv(
  rows: readonly StocktakingWarehouseReportRow[],
  locale: Locale,
  warehouseName: (id: string) => string,
): string {
  const headers = [
    "warehouse",
    "lastStocktakingAt",
    "sessionCount",
    "countedItems",
    "unresolvedVariances",
    "postedAdjustments",
  ];
  const body = rows.map((r) =>
    [
      warehouseName(r.warehouseId),
      r.lastStocktakingAt ?? "",
      r.sessionCount,
      r.countedItems,
      r.unresolvedVariances,
      r.postedAdjustments,
    ]
      .map((c) => esc(String(c)))
      .join(","),
  );
  return `${bom(locale)}${headers.join(",")}\n${body.join("\n")}\n`;
}

export function exportStocktakingItemHistoryCsv(
  rows: readonly StocktakingItemHistoryRow[],
  locale: Locale,
  warehouseName: (id: string) => string,
): string {
  const headers = [
    "itemCode",
    "itemName",
    "warehouse",
    "stocktakingAt",
    "snapshotQty",
    "physicalQty",
    "variance",
    "finalPostedAdjustment",
    "sessionNumber",
  ];
  const body = rows.map((r) =>
    [
      r.itemCode,
      locale === "ar" ? r.nameAr : r.nameEn,
      warehouseName(r.warehouseId),
      r.stocktakingAt,
      r.snapshotQty ?? "",
      r.physicalQty ?? "",
      r.variance ?? "",
      r.finalPostedAdjustment ?? "",
      r.sessionNumber,
    ]
      .map((c) => esc(String(c)))
      .join(","),
  );
  return `${bom(locale)}${headers.join(",")}\n${body.join("\n")}\n`;
}

export function exportStocktakingAdjustmentHistoryCsv(
  rows: readonly StocktakingAdjustmentHistoryRow[],
  locale: Locale,
  warehouseName: (id: string) => string,
): string {
  const headers = [
    "sessionNumber",
    "lineId",
    "movementId",
    "itemCode",
    "itemName",
    "warehouse",
    "adjustmentQty",
    "postingDate",
    "postingStatus",
  ];
  const body = rows.map((r) =>
    [
      r.sessionNumber,
      r.lineId,
      r.movementId,
      r.itemCode,
      locale === "ar" ? r.nameAr : r.nameEn,
      warehouseName(r.warehouseId),
      r.adjustmentQty ?? "",
      r.postingDate,
      r.postingStatus,
    ]
      .map((c) => esc(String(c)))
      .join(","),
  );
  return `${bom(locale)}${headers.join(",")}\n${body.join("\n")}\n`;
}
