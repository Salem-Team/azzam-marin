/**
 * Inventory report projections — read-only over ledger balances + movements.
 * Never mutates stock. Never invents warehouse qty from catalog-demo qtyOnHand.
 */

import type { CatalogItem } from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import type {
  WarehouseRecord,
  WarehouseStockBalance,
} from "@/types/warehouse";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { listLowStockRows } from "@/lib/inventory-low-stock";
import { movementDirection, type StockMovement, type StockMovementType } from "@/lib/inventory-stock-store";
import {
  buildInventoryBalanceRows,
  buildWarehouseLowStockRows,
  shortagePercent,
  stockBalanceStatus,
  type InventoryBalanceRow,
  type StockBalanceStatus,
  type WarehouseLowStockRow,
} from "@/lib/inventory-overview";

export type InventoryReportId =
  | "qty-per-item"
  | "inventory-value"
  | "low-stock"
  | "slow-moving"
  | "best-selling"
  | "fast-moving"
  | "stock-movements"
  | "transfers"
  | "adjustments"
  | "purchase-receipts"
  | "stocktaking";

export type InventoryReportAvailability =
  | { status: "available" }
  | {
      status: "blocked";
      reasonEn: string;
      reasonAr: string;
      blockedBy: "sales" | "costing" | "backend";
    };

/**
 * Best-sellers use posted sales invoices − posted returns (net sold).
 * Never derived from warehouse transfers or generic stock issues.
 */
export function bestSellingReportAvailability(): InventoryReportAvailability {
  return { status: "available" };
}

export function inventoryReportAvailability(
  id: InventoryReportId,
): InventoryReportAvailability {
  if (id === "best-selling") return bestSellingReportAvailability();
  return { status: "available" };
}

// ─── Best-selling (TA-05-16) ─────────────────────────────────────────────────

export interface BestSellingRow {
  key: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  netSoldQty: number;
  rank: number;
}

export interface BestSellingOptions {
  /** Net sold map from sales returns store (invoice − returns). */
  netSoldByItem: ReadonlyMap<string, number>;
}

export function buildBestSellingReport(
  items: readonly CatalogItem[],
  opts: BestSellingOptions,
): BestSellingRow[] {
  const itemById = new Map(items.map((i) => [i.id, i]));
  const rows: BestSellingRow[] = [];
  for (const [itemId, qty] of opts.netSoldByItem) {
    if (qty <= 0) continue;
    const item = itemById.get(itemId);
    if (!item) continue;
    rows.push({
      key: itemId,
      itemId: item.id,
      itemCode: item.itemCode,
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      netSoldQty: qty,
      rank: 0,
    });
  }
  rows.sort(
    (a, b) => b.netSoldQty - a.netSoldQty || a.itemCode.localeCompare(b.itemCode),
  );
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

export function exportBestSellingCsv(
  rows: readonly BestSellingRow[],
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? ["الترتيب", "كود الصنف", "الاسم", "صافي الكمية المباعة"]
      : ["Rank", "Item code", "Name", "Net sold qty"];
  const lines = [headers.join(",")];
  for (const r of rows) {
    const name = locale === "ar" ? r.nameAr : r.nameEn;
    lines.push(
      [r.rank, r.itemCode, csvEscape(name), r.netSoldQty].join(","),
    );
  }
  return lines.join("\n");
}

// ─── Qty per item (TA-05-12) ─────────────────────────────────────────────────

export interface QtyPerItemRow {
  key: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  partNumber: string;
  oemNumber: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseNameEn: string;
  warehouseNameAr: string;
  qty: number;
  totalAcrossWarehouses: number;
  minStock: number;
  status: StockBalanceStatus;
  /** Always ledger — rows only exist when a balance record exists. */
  qtySource: "ledger";
}

export function buildQtyPerItemReport(
  balances: readonly WarehouseStockBalance[],
  warehouses: readonly WarehouseRecord[],
  items: readonly CatalogItem[],
  opts?: { warehouseId?: string },
): QtyPerItemRow[] {
  const totals = new Map<string, number>();
  for (const b of balances) {
    totals.set(b.itemId, (totals.get(b.itemId) ?? 0) + b.qty);
  }
  const base = buildInventoryBalanceRows(balances, warehouses, items);
  const filtered = opts?.warehouseId
    ? base.filter((r) => r.warehouseId === opts.warehouseId)
    : base;
  return filtered.map((r) => ({
    key: r.key,
    itemId: r.itemId,
    itemCode: r.itemCode,
    nameEn: r.nameEn,
    nameAr: r.nameAr,
    partNumber: r.partNumber,
    oemNumber: r.oemNumber,
    warehouseId: r.warehouseId,
    warehouseCode: r.warehouseCode,
    warehouseNameEn: r.warehouseNameEn,
    warehouseNameAr: r.warehouseNameAr,
    qty: r.qty,
    totalAcrossWarehouses: totals.get(r.itemId) ?? r.qty,
    minStock: r.minStock,
    status: r.status,
    qtySource: "ledger",
  }));
}

export interface QtyPerItemConsolidatedRow {
  key: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  partNumber: string;
  oemNumber: string;
  totalQty: number;
  warehouseCount: number;
  minStock: number;
  status: StockBalanceStatus;
  qtySource: "ledger";
}

export function buildQtyPerItemConsolidated(
  balances: readonly WarehouseStockBalance[],
  items: readonly CatalogItem[],
): QtyPerItemConsolidatedRow[] {
  const itemById = new Map(items.map((i) => [i.id, i]));
  const agg = new Map<
    string,
    { totalQty: number; warehouseCount: number }
  >();
  for (const b of balances) {
    const cur = agg.get(b.itemId) ?? { totalQty: 0, warehouseCount: 0 };
    cur.totalQty += b.qty;
    cur.warehouseCount += 1;
    agg.set(b.itemId, cur);
  }
  const rows: QtyPerItemConsolidatedRow[] = [];
  for (const [itemId, a] of agg) {
    const item = itemById.get(itemId);
    if (!item) continue;
    rows.push({
      key: itemId,
      itemId,
      itemCode: item.itemCode,
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      partNumber: (item.partNumber ?? "").trim(),
      oemNumber: (item.oemNumber ?? "").trim(),
      totalQty: a.totalQty,
      warehouseCount: a.warehouseCount,
      minStock: item.minStock,
      status: stockBalanceStatus(a.totalQty, item.minStock),
      qtySource: "ledger",
    });
  }
  rows.sort((a, b) => a.itemCode.localeCompare(b.itemCode));
  return rows;
}

// ─── Inventory value (TA-05-13) ──────────────────────────────────────────────

export type ValuationBasis = "catalog-cost-estimate";

export interface InventoryValueRow {
  key: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseNameEn: string;
  warehouseNameAr: string;
  qty: number;
  costUsd: number | null;
  costEgp: number | null;
  valueUsd: number | null;
  valueEgp: number | null;
  basis: ValuationBasis;
}

export interface InventoryValueSummary {
  basis: ValuationBasis;
  /** ISO date (UTC calendar day) of the estimate. */
  calculationDate: string;
  quantityBasis: "ledger";
  unitCostSource: "catalog-current";
  currencies: Array<"USD" | "EGP">;
  totalValueUsd: number | null;
  totalValueEgp: number | null;
  pricedLineCount: number;
  unpricedLineCount: number;
  disclaimerEn: string;
  disclaimerAr: string;
}

const VALUE_DISCLAIMER_EN =
  "Estimated value = ledger quantity × current catalog cost. Not FIFO, weighted average, or landed-cost accounting.";
const VALUE_DISCLAIMER_AR =
  "القيمة التقديرية = كمية الدفتر × تكلفة الكتالوج الحالية. ليست FIFO ولا متوسطًا مرجحًا ولا تكلفة وصول.";

export function buildInventoryValueReport(
  balances: readonly WarehouseStockBalance[],
  warehouses: readonly WarehouseRecord[],
  items: readonly CatalogItem[],
  opts?: { warehouseId?: string },
): { rows: InventoryValueRow[]; summary: InventoryValueSummary } {
  const whById = new Map(warehouses.map((w) => [w.id, w]));
  const itemById = new Map(items.map((i) => [i.id, i]));
  const rows: InventoryValueRow[] = [];
  let totalUsd = 0;
  let totalEgp = 0;
  let pricedUsd = 0;
  let pricedEgp = 0;
  let unpriced = 0;

  for (const b of balances) {
    if (opts?.warehouseId && b.warehouseId !== opts.warehouseId) continue;
    const wh = whById.get(b.warehouseId);
    const item = itemById.get(b.itemId);
    if (!wh || !item) continue;

    const costUsd =
      Number.isFinite(item.costUsd) && item.costUsd > 0 ? item.costUsd : null;
    const costEgp =
      item.costEgp != null &&
      Number.isFinite(item.costEgp) &&
      item.costEgp > 0
        ? item.costEgp
        : null;
    const valueUsd = costUsd != null ? b.qty * costUsd : null;
    const valueEgp = costEgp != null ? b.qty * costEgp : null;
    if (valueUsd != null) {
      totalUsd += valueUsd;
      pricedUsd += 1;
    }
    if (valueEgp != null) {
      totalEgp += valueEgp;
      pricedEgp += 1;
    }
    if (valueUsd == null && valueEgp == null) unpriced += 1;

    rows.push({
      key: `${b.warehouseId}:${b.itemId}`,
      itemId: item.id,
      itemCode: item.itemCode,
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      warehouseId: wh.id,
      warehouseCode: wh.code,
      warehouseNameEn: wh.nameEn,
      warehouseNameAr: wh.nameAr,
      qty: b.qty,
      costUsd,
      costEgp,
      valueUsd,
      valueEgp,
      basis: "catalog-cost-estimate",
    });
  }

  rows.sort(
    (a, b) =>
      a.itemCode.localeCompare(b.itemCode) ||
      a.warehouseCode.localeCompare(b.warehouseCode),
  );

  return {
    rows,
    summary: {
      basis: "catalog-cost-estimate",
      calculationDate: new Date().toISOString().slice(0, 10),
      quantityBasis: "ledger",
      unitCostSource: "catalog-current",
      currencies: ["USD", "EGP"],
      totalValueUsd: pricedUsd > 0 ? totalUsd : null,
      totalValueEgp: pricedEgp > 0 ? totalEgp : null,
      pricedLineCount: Math.max(pricedUsd, pricedEgp),
      unpricedLineCount: unpriced,
      disclaimerEn: VALUE_DISCLAIMER_EN,
      disclaimerAr: VALUE_DISCLAIMER_AR,
    },
  };
}

// ─── Low stock (TA-05-14) — warehouse-scoped ledger ──────────────────────────

export interface LowStockReportRow extends WarehouseLowStockRow {
  deficit: number;
}

export function buildLowStockReport(
  balances: readonly WarehouseStockBalance[],
  warehouses: readonly WarehouseRecord[],
  items: readonly CatalogItem[],
  opts?: { warehouseId?: string },
): LowStockReportRow[] {
  const warehouseRows = buildWarehouseLowStockRows(
    balances,
    warehouses,
    items,
  ).map((r) => ({
    ...r,
    deficit: Math.max(0, r.minStock - r.qty),
  }));
  if (opts?.warehouseId) {
    return warehouseRows.filter((r) => r.warehouseId === opts.warehouseId);
  }
  const rows = [...warehouseRows];
  /**
   * Company view must match dashboard / smart-alerts (`listLowStockRows`):
   * operational ledger qty (0 when no balance rows). Warehouse-scoped rows
   * only iterate existing balances, so items never received were invisible.
   */
  const covered = new Set(rows.map((r) => r.itemId));
  for (const company of listLowStockRows(items)) {
    if (covered.has(company.itemId)) continue;
    rows.push({
      key: `company:${company.itemId}`,
      itemId: company.itemId,
      itemCode: company.itemCode,
      nameEn: company.nameEn,
      nameAr: company.nameAr,
      warehouseId: "",
      warehouseCode: "—",
      warehouseNameEn: "No warehouse balance",
      warehouseNameAr: "بدون رصيد مخزن",
      qty: company.current,
      minStock: company.min,
      shortagePct: shortagePercent(company.current, company.min),
      status: company.status,
      deficit: Math.max(0, company.min - company.current),
    });
  }
  rows.sort(
    (a, b) =>
      b.shortagePct - a.shortagePct ||
      a.qty - b.qty ||
      a.itemCode.localeCompare(b.itemCode),
  );
  return rows;
}

// ─── Slow / fast moving (TA-05-15 / TA-05-17) ────────────────────────────────

export type SlowMovingClass =
  | "no_history"
  | "no_movement_in_period"
  | "slow"
  | "active";

export interface SlowMovingRow {
  key: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseNameEn: string;
  warehouseNameAr: string;
  currentQty: number;
  lastMovementAt: string | null;
  daysSinceLastMovement: number | null;
  qtyMovedInPeriod: number;
  movementCountInPeriod: number;
  classification: SlowMovingClass;
}

export interface SlowMovingOptions {
  period: DateRangeValue;
  /** Days without movement to classify as slow (default 30). */
  inactivityDays?: number;
  warehouseId?: string;
  /** Reference "now" for days-since (tests). */
  now?: Date;
}

function movementInRange(
  m: StockMovement,
  period: DateRangeValue,
): boolean {
  return isoDateInRange(m.createdAt.slice(0, 10), period);
}

export function buildSlowMovingReport(
  balances: readonly WarehouseStockBalance[],
  movements: readonly StockMovement[],
  warehouses: readonly WarehouseRecord[],
  items: readonly CatalogItem[],
  opts: SlowMovingOptions,
): SlowMovingRow[] {
  const inactivityDays = opts.inactivityDays ?? 30;
  const now = opts.now ?? new Date();
  const whById = new Map(warehouses.map((w) => [w.id, w]));
  const itemById = new Map(items.map((i) => [i.id, i]));

  const lastByKey = new Map<string, string>();
  const periodQty = new Map<string, number>();
  const periodCount = new Map<string, number>();

  for (const m of movements) {
    const key = `${m.warehouseId}:${m.itemId}`;
    const prev = lastByKey.get(key);
    if (!prev || m.createdAt > prev) lastByKey.set(key, m.createdAt);
    if (movementInRange(m, opts.period)) {
      periodQty.set(key, (periodQty.get(key) ?? 0) + m.qty);
      periodCount.set(key, (periodCount.get(key) ?? 0) + 1);
    }
  }

  const rows: SlowMovingRow[] = [];
  for (const b of balances) {
    if (opts.warehouseId && b.warehouseId !== opts.warehouseId) continue;
    const wh = whById.get(b.warehouseId);
    const item = itemById.get(b.itemId);
    if (!wh || !item) continue;
    const key = `${b.warehouseId}:${b.itemId}`;
    const lastAt = lastByKey.get(key) ?? null;
    const moved = periodQty.get(key) ?? 0;
    const count = periodCount.get(key) ?? 0;

    let daysSince: number | null = null;
    let classification: SlowMovingClass;
    if (!lastAt) {
      classification = "no_history";
    } else {
      const lastMs = Date.parse(lastAt);
      daysSince = Number.isFinite(lastMs)
        ? Math.floor((now.getTime() - lastMs) / 86_400_000)
        : null;
      if (daysSince != null && daysSince >= inactivityDays) {
        classification = "slow";
      } else if (count === 0) {
        classification = "no_movement_in_period";
      } else {
        classification = "active";
      }
    }

    rows.push({
      key,
      itemId: item.id,
      itemCode: item.itemCode,
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      warehouseId: wh.id,
      warehouseCode: wh.code,
      warehouseNameEn: wh.nameEn,
      warehouseNameAr: wh.nameAr,
      currentQty: b.qty,
      lastMovementAt: lastAt,
      daysSinceLastMovement: daysSince,
      qtyMovedInPeriod: moved,
      movementCountInPeriod: count,
      classification,
    });
  }

  rows.sort(
    (a, b) =>
      (b.daysSinceLastMovement ?? -1) - (a.daysSinceLastMovement ?? -1) ||
      a.itemCode.localeCompare(b.itemCode),
  );
  return rows;
}

export interface FastMovingRow {
  key: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  warehouseId: string | null;
  warehouseCode: string | null;
  issueQty: number;
  transferOutQty: number;
  outboundQty: number;
  outboundTxnCount: number;
  issueTxnCount: number;
  currentQty: number | null;
  avgDailyOutbound: number;
}

export interface FastMovingOptions {
  period: DateRangeValue;
  warehouseId?: string;
  /** Rank by issue only (default) or all outbound including transfers. */
  mode?: "issue" | "all-outbound";
  /** Include zero-activity items (default false). */
  includeZero?: boolean;
}

export function buildFastMovingReport(
  movements: readonly StockMovement[],
  balances: readonly WarehouseStockBalance[],
  warehouses: readonly WarehouseRecord[],
  items: readonly CatalogItem[],
  opts: FastMovingOptions,
): FastMovingRow[] {
  const mode = opts.mode ?? "issue";
  const itemById = new Map(items.map((i) => [i.id, i]));
  const whById = new Map(warehouses.map((w) => [w.id, w]));
  const daySpan = Math.max(
    1,
    Math.ceil(
      (opts.period.end.getTime() - opts.period.start.getTime()) /
        86_400_000,
    ) + 1,
  );

  type Agg = {
    issueQty: number;
    transferOutQty: number;
    outboundTxnCount: number;
    issueTxnCount: number;
  };
  const byItemWh = new Map<string, Agg>();

  for (const m of movements) {
    if (!movementInRange(m, opts.period)) continue;
    if (opts.warehouseId && m.warehouseId !== opts.warehouseId) continue;
    if (m.type !== "issue" && m.type !== "transfer_out") continue;
    const key = `${m.warehouseId}:${m.itemId}`;
    const cur = byItemWh.get(key) ?? {
      issueQty: 0,
      transferOutQty: 0,
      outboundTxnCount: 0,
      issueTxnCount: 0,
    };
    if (m.type === "issue") {
      cur.issueQty += m.qty;
      cur.issueTxnCount += 1;
    } else {
      cur.transferOutQty += m.qty;
    }
    cur.outboundTxnCount += 1;
    byItemWh.set(key, cur);
  }

  const balQty = new Map<string, number>();
  for (const b of balances) {
    balQty.set(`${b.warehouseId}:${b.itemId}`, b.qty);
  }

  const rows: FastMovingRow[] = [];
  for (const [key, a] of byItemWh) {
    const [warehouseId, itemId] = key.split(":");
    const item = itemById.get(itemId!);
    const wh = whById.get(warehouseId!);
    if (!item || !wh) continue;
    const outboundQty = a.issueQty + a.transferOutQty;
    const rankQty = mode === "issue" ? a.issueQty : outboundQty;
    if (!opts.includeZero && rankQty <= 0) continue;
    rows.push({
      key,
      itemId: item.id,
      itemCode: item.itemCode,
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      warehouseId: wh.id,
      warehouseCode: wh.code,
      issueQty: a.issueQty,
      transferOutQty: a.transferOutQty,
      outboundQty,
      outboundTxnCount: a.outboundTxnCount,
      issueTxnCount: a.issueTxnCount,
      currentQty: balQty.get(key) ?? null,
      avgDailyOutbound: rankQty / daySpan,
    });
  }

  rows.sort(
    (a, b) =>
      (mode === "issue"
        ? b.issueQty - a.issueQty
        : b.outboundQty - a.outboundQty) ||
      b.outboundTxnCount - a.outboundTxnCount ||
      a.itemCode.localeCompare(b.itemCode),
  );
  return rows;
}

// ─── Stock movements (TA-05-18) ──────────────────────────────────────────────

export interface MovementReportRow {
  key: string;
  movementId: string;
  createdAt: string;
  type: StockMovementType;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseNameEn: string;
  warehouseNameAr: string;
  toWarehouseId: string | null;
  toWarehouseCode: string | null;
  /** Absolute quantity on the movement record. */
  qty: number;
  qtyIn: number;
  qtyOut: number;
  /** Null when signed delta cannot be determined (e.g. adjustment). */
  balanceAfter: number | null;
  referenceType: string;
  referenceId: string;
  reason: string;
  operationId: string;
}

export interface MovementReportOptions {
  period?: DateRangeValue | null;
  warehouseId?: string;
  itemId?: string;
  type?: StockMovementType | "";
  referenceQuery?: string;
}

function isInbound(type: StockMovementType): boolean {
  return type === "receipt" || type === "transfer_in";
}

function isOutbound(type: StockMovementType): boolean {
  return type === "issue" || type === "transfer_out";
}

/** Signed delta for ledger replay. Adjustments return null (sign unknown on record). */
export function movementSignedDelta(m: StockMovement): number | null {
  const dir = movementDirection(m);
  if (dir === "in") return m.qty;
  if (dir === "out") return -m.qty;
  // Legacy unsigned adjustment with no reliable signal — never invent a sign.
  return null;
}

export function computeBalanceAfterByMovementIdStrict(
  movements: readonly StockMovement[],
): Map<string, number | null> {
  const sorted = [...movements].sort((a, b) => {
    const t = a.createdAt.localeCompare(b.createdAt);
    if (t !== 0) return t;
    return a.id.localeCompare(b.id);
  });
  const running = new Map<string, number>();
  const after = new Map<string, number | null>();
  for (const m of sorted) {
    const key = `${m.warehouseId}:${m.itemId}`;
    const cur = running.get(key) ?? 0;
    const delta = movementSignedDelta(m);
    if (delta == null) {
      // Adjustment: infer by not knowing — mark null, do not update running
      // (would require live balance). Keep running unchanged to avoid inventing sign.
      after.set(m.id, null);
      continue;
    }
    const next = cur + delta;
    running.set(key, next);
    after.set(m.id, next);
  }
  return after;
}

export function buildStockMovementReport(
  movements: readonly StockMovement[],
  warehouses: readonly WarehouseRecord[],
  items: readonly CatalogItem[],
  opts: MovementReportOptions = {},
): MovementReportRow[] {
  const whById = new Map(warehouses.map((w) => [w.id, w]));
  const itemById = new Map(items.map((i) => [i.id, i]));
  const balanceAfter = computeBalanceAfterByMovementIdStrict(movements);
  const refQ = (opts.referenceQuery ?? "").trim().toLowerCase();

  const rows: MovementReportRow[] = [];
  for (const m of movements) {
    if (opts.period && !movementInRange(m, opts.period)) continue;
    if (opts.warehouseId && m.warehouseId !== opts.warehouseId) continue;
    if (opts.itemId && m.itemId !== opts.itemId) continue;
    if (opts.type && m.type !== opts.type) continue;
    if (refQ) {
      const hay = `${m.referenceId ?? ""} ${m.referenceType ?? ""} ${m.reason} ${m.id} ${m.operationId ?? ""}`.toLowerCase();
      if (!hay.includes(refQ)) continue;
    }
    const wh = whById.get(m.warehouseId);
    const item = itemById.get(m.itemId);
    if (!wh || !item) continue;
    const toWh = m.toWarehouseId
      ? whById.get(m.toWarehouseId)
      : undefined;
    rows.push({
      key: m.id,
      movementId: m.id,
      createdAt: m.createdAt,
      type: m.type,
      itemId: item.id,
      itemCode: item.itemCode,
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      warehouseId: wh.id,
      warehouseCode: wh.code,
      warehouseNameEn: wh.nameEn,
      warehouseNameAr: wh.nameAr,
      toWarehouseId: m.toWarehouseId ?? null,
      toWarehouseCode: toWh?.code ?? null,
      qty: m.qty,
      qtyIn: isInbound(m.type) ? m.qty : 0,
      qtyOut: isOutbound(m.type) ? m.qty : 0,
      balanceAfter: balanceAfter.get(m.id) ?? null,
      referenceType: m.referenceType ?? "",
      referenceId: m.referenceId ?? "",
      reason: m.reason,
      operationId: m.operationId ?? "",
    });
  }

  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// ─── Transfers (TA-05-19) ────────────────────────────────────────────────────

export type TransferReportStatus = "complete" | "incomplete";

export interface TransferReportRow {
  key: string;
  transferKey: string;
  createdAt: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  fromWarehouseId: string;
  fromWarehouseCode: string;
  toWarehouseId: string;
  toWarehouseCode: string;
  qty: number;
  status: TransferReportStatus;
  outMovementId: string | null;
  inMovementId: string | null;
  referenceId: string;
  reason: string;
}

export function buildTransferReport(
  movements: readonly StockMovement[],
  warehouses: readonly WarehouseRecord[],
  items: readonly CatalogItem[],
  opts?: { period?: DateRangeValue | null; warehouseId?: string; itemId?: string },
): TransferReportRow[] {
  const whById = new Map(warehouses.map((w) => [w.id, w]));
  const itemById = new Map(items.map((i) => [i.id, i]));
  const outs = movements.filter((m) => m.type === "transfer_out");
  const ins = movements.filter((m) => m.type === "transfer_in");

  const usedIn = new Set<string>();
  const rows: TransferReportRow[] = [];

  for (const out of outs) {
    if (opts?.period && !movementInRange(out, opts.period)) continue;
    if (
      opts?.warehouseId &&
      out.warehouseId !== opts.warehouseId &&
      out.toWarehouseId !== opts.warehouseId
    ) {
      continue;
    }
    if (opts?.itemId && out.itemId !== opts.itemId) continue;

    let inbound: StockMovement | undefined;
    if (out.operationId?.endsWith(":out")) {
      const base = out.operationId.slice(0, -4);
      inbound = ins.find((i) => i.operationId === `${base}:in`);
    }
    if (!inbound && out.referenceId) {
      inbound = ins.find(
        (i) =>
          i.referenceId === out.referenceId &&
          i.itemId === out.itemId &&
          i.qty === out.qty &&
          !usedIn.has(i.id),
      );
    }
    if (!inbound && out.toWarehouseId) {
      inbound = ins.find(
        (i) =>
          i.warehouseId === out.toWarehouseId &&
          i.itemId === out.itemId &&
          i.qty === out.qty &&
          Math.abs(Date.parse(i.createdAt) - Date.parse(out.createdAt)) <
            5000 &&
          !usedIn.has(i.id),
      );
    }

    if (inbound) usedIn.add(inbound.id);

    const item = itemById.get(out.itemId);
    const from = whById.get(out.warehouseId);
    const toId = out.toWarehouseId ?? inbound?.warehouseId;
    const to = toId ? whById.get(toId) : undefined;
    if (!item || !from) continue;

    rows.push({
      key: out.id,
      transferKey: out.operationId?.replace(/:out$/, "") ?? out.id,
      createdAt: out.createdAt,
      itemId: item.id,
      itemCode: item.itemCode,
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      fromWarehouseId: from.id,
      fromWarehouseCode: from.code,
      toWarehouseId: to?.id ?? toId ?? "",
      toWarehouseCode: to?.code ?? "—",
      qty: out.qty,
      status: inbound ? "complete" : "incomplete",
      outMovementId: out.id,
      inMovementId: inbound?.id ?? null,
      referenceId: out.referenceId ?? "",
      reason: out.reason,
    });
  }

  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return rows;
}

// ─── CSV helpers ─────────────────────────────────────────────────────────────

function csvEscape(v: string | number | null | undefined): string {
  const s = v == null ? "" : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function csvTable(
  headers: string[],
  lines: Array<Array<string | number | null | undefined>>,
): string {
  const out = [headers.map(csvEscape).join(",")];
  for (const row of lines) out.push(row.map(csvEscape).join(","));
  return `\uFEFF${out.join("\n")}`;
}

export function exportQtyPerItemCsv(
  rows: readonly QtyPerItemRow[],
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "كود الصنف",
          "الاسم",
          "المخزن",
          "الرصيد",
          "الإجمالي",
          "الحد الأدنى",
          "الحالة",
          "المصدر",
        ]
      : [
          "Item Code",
          "Name",
          "Warehouse",
          "Qty",
          "Total",
          "Min",
          "Status",
          "Source",
        ];
  return csvTable(
    headers,
    rows.map((r) => [
      r.itemCode,
      locale === "ar" ? r.nameAr : r.nameEn,
      r.warehouseCode,
      r.qty,
      r.totalAcrossWarehouses,
      r.minStock,
      r.status,
      r.qtySource,
    ]),
  );
}

export function exportInventoryValueCsv(
  rows: readonly InventoryValueRow[],
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "كود الصنف",
          "المخزن",
          "الكمية",
          "تكلفة USD",
          "قيمة USD",
          "تكلفة EGP",
          "قيمة EGP",
          "الأساس",
        ]
      : [
          "Item Code",
          "Warehouse",
          "Qty",
          "Cost USD",
          "Value USD",
          "Cost EGP",
          "Value EGP",
          "Basis",
        ];
  return csvTable(
    headers,
    rows.map((r) => [
      r.itemCode,
      r.warehouseCode,
      r.qty,
      r.costUsd,
      r.valueUsd,
      r.costEgp,
      r.valueEgp,
      r.basis,
    ]),
  );
}

export function exportLowStockReportCsv(
  rows: readonly LowStockReportRow[],
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? ["كود الصنف", "المخزن", "الرصيد", "الحد", "العجز", "الحالة"]
      : ["Item Code", "Warehouse", "Qty", "Min", "Deficit", "Status"];
  return csvTable(
    headers,
    rows.map((r) => [
      r.itemCode,
      r.warehouseCode,
      r.qty,
      r.minStock,
      r.deficit,
      r.status,
    ]),
  );
}

export function exportSlowMovingCsv(
  rows: readonly SlowMovingRow[],
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "كود الصنف",
          "المخزن",
          "الرصيد",
          "آخر حركة",
          "أيام",
          "كمية الفترة",
          "التصنيف",
        ]
      : [
          "Item Code",
          "Warehouse",
          "Qty",
          "Last Movement",
          "Days",
          "Period Qty",
          "Class",
        ];
  return csvTable(
    headers,
    rows.map((r) => [
      r.itemCode,
      r.warehouseCode,
      r.currentQty,
      r.lastMovementAt,
      r.daysSinceLastMovement,
      r.qtyMovedInPeriod,
      r.classification,
    ]),
  );
}

export function exportFastMovingCsv(
  rows: readonly FastMovingRow[],
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "كود الصنف",
          "المخزن",
          "صرف",
          "تحويل خارج",
          "إجمالي خارج",
          "متوسط يومي",
        ]
      : [
          "Item Code",
          "Warehouse",
          "Issue Qty",
          "Transfer Out",
          "Outbound",
          "Avg Daily",
        ];
  return csvTable(
    headers,
    rows.map((r) => [
      r.itemCode,
      r.warehouseCode,
      r.issueQty,
      r.transferOutQty,
      r.outboundQty,
      r.avgDailyOutbound.toFixed(3),
    ]),
  );
}

export function exportMovementReportCsv(
  rows: readonly MovementReportRow[],
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "المرجع",
          "التاريخ",
          "النوع",
          "الصنف",
          "المخزن",
          "دخول",
          "خروج",
          "الرصيد بعد",
          "مستند",
        ]
      : [
          "Id",
          "Date",
          "Type",
          "Item",
          "Warehouse",
          "In",
          "Out",
          "Balance After",
          "Reference",
        ];
  return csvTable(
    headers,
    rows.map((r) => [
      r.movementId,
      r.createdAt,
      r.type,
      r.itemCode,
      r.warehouseCode,
      r.type === "adjustment" ? "" : r.qtyIn,
      r.type === "adjustment" ? r.qty : r.qtyOut,
      r.balanceAfter,
      r.referenceId,
    ]),
  );
}

export function exportTransferReportCsv(
  rows: readonly TransferReportRow[],
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "المرجع",
          "التاريخ",
          "الصنف",
          "من",
          "إلى",
          "الكمية",
          "الحالة",
        ]
      : [
          "Key",
          "Date",
          "Item",
          "From",
          "To",
          "Qty",
          "Status",
        ];
  return csvTable(
    headers,
    rows.map((r) => [
      r.transferKey,
      r.createdAt,
      r.itemCode,
      r.fromWarehouseCode,
      r.toWarehouseCode,
      r.qty,
      r.status,
    ]),
  );
}

/** Re-export balance row type for filters that reuse overview helpers. */
export type { InventoryBalanceRow, StockBalanceStatus };
