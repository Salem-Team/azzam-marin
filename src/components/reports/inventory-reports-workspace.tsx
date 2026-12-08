"use client";

import Link from "next/link";
import { Suspense, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { InventoryReportsOverview } from "@/components/reports/inventory-reports-overview";
import { StocktakingReportsPanel } from "@/components/reports/stocktaking-reports-panel";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tir } from "@/i18n/inventory-reports";
import { to } from "@/i18n/ops";
import { resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { formatDateTime, formatMoney } from "@/lib/format";
import {
  buildBestSellingReport,
  buildFastMovingReport,
  buildInventoryValueReport,
  buildLowStockReport,
  buildQtyPerItemConsolidated,
  buildQtyPerItemReport,
  buildSlowMovingReport,
  buildStockMovementReport,
  buildTransferReport,
  exportBestSellingCsv,
  exportFastMovingCsv,
  exportInventoryValueCsv,
  exportLowStockReportCsv,
  exportMovementReportCsv,
  exportQtyPerItemCsv,
  exportSlowMovingCsv,
  exportTransferReportCsv,
  inventoryReportAvailability,
  type InventoryReportId,
  type SlowMovingClass,
} from "@/lib/inventory-reports";
import {
  buildAdjustmentReport,
  exportAdjustmentReportCsv,
} from "@/lib/inventory-operations";
import {
  buildPurchaseReceiptReport,
  exportPurchaseReceiptReportCsv,
} from "@/lib/purchasing-cross-module";
import {
  useStockMovements,
  useWarehouseStock,
  type StockMovementType,
} from "@/lib/inventory-stock-store";
import { useItems } from "@/lib/items-store";
import { useGoodsReceipts } from "@/lib/goods-receipts-store";
import {
  netSoldQuantityByItem,
  useSalesReturns,
} from "@/lib/sales-returns-store";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import type {
  StocktakingPostingFilter,
  StocktakingReportView,
  StocktakingVarianceFilter,
} from "@/lib/stocktaking-reports";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import { formatIsoDate } from "@/lib/format";
import type { StocktakingKind, StocktakingStatus } from "@/types/stocktaking";

const TABS: InventoryReportId[] = [
  "qty-per-item",
  "inventory-value",
  "low-stock",
  "slow-moving",
  "best-selling",
  "fast-moving",
  "stock-movements",
  "transfers",
  "adjustments",
  "purchase-receipts",
  "stocktaking",
];

function tabLabel(locale: "en" | "ar", id: InventoryReportId): string {
  const map: Record<InventoryReportId, Parameters<typeof tir>[1]> = {
    "qty-per-item": "ir.tab.qty",
    "inventory-value": "ir.tab.value",
    "low-stock": "ir.tab.low",
    "slow-moving": "ir.tab.slow",
    "best-selling": "ir.tab.best",
    "fast-moving": "ir.tab.fast",
    "stock-movements": "ir.tab.movements",
    transfers: "ir.tab.transfers",
    adjustments: "ir.tab.adjustments",
    "purchase-receipts": "ir.tab.purchaseReceipts",
    stocktaking: "ir.tab.stocktaking",
  };
  return tir(locale, map[id]);
}

function parseReportId(raw: string | null): InventoryReportId {
  if (raw && (TABS as readonly string[]).includes(raw)) {
    return raw as InventoryReportId;
  }
  return "qty-per-item";
}

function parseStkView(raw: string | null): StocktakingReportView {
  const allowed: StocktakingReportView[] = [
    "summary",
    "variance",
    "warehouse",
    "item-history",
    "adjustments",
  ];
  if (raw && (allowed as readonly string[]).includes(raw)) {
    return raw as StocktakingReportView;
  }
  return "summary";
}

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function pageSlice<T>(rows: readonly T[], page: number, pageSize: number): T[] {
  const start = (page - 1) * pageSize;
  return rows.slice(start, start + pageSize);
}

function ReportsInner() {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const searchParams = useSearchParams();
  const warehouses = useWarehouses();
  const items = useItems();
  const balances = useWarehouseStock();
  const movements = useStockMovements();
  useGoodsReceipts();
  useSalesInvoices();
  useSalesReturns();
  const stkExportRef = useRef<(() => string | null) | null>(null);

  const [tab, setTab] = useState<InventoryReportId>(() =>
    parseReportId(searchParams.get("tab")),
  );
  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("thisYear"),
  );
  const [warehouseId, setWarehouseId] = useState(
    () => searchParams.get("warehouse") ?? "",
  );
  const [query, setQuery] = useState("");
  const [qtyMode, setQtyMode] = useState<"warehouse" | "consolidated">(
    "warehouse",
  );
  const [inactivityDays, setInactivityDays] = useState("30");
  const [fastMode, setFastMode] = useState<"issue" | "all-outbound">("issue");
  const [movementType, setMovementType] = useState<StockMovementType | "">("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const stkInitialView = parseStkView(searchParams.get("view"));
  const stkInitialKind = ((): "" | StocktakingKind => {
    const k = searchParams.get("kind");
    return k === "periodic" || k === "surprise" ? k : "";
  })();
  const stkInitialStatus = ((): "" | StocktakingStatus => {
    const s = searchParams.get("status");
    return s ? (s as StocktakingStatus) : "";
  })();
  const stkInitialVariance = ((): StocktakingVarianceFilter => {
    const v = searchParams.get("variance");
    if (
      v === "positive" ||
      v === "negative" ||
      v === "zero" ||
      v === "any"
    ) {
      return v;
    }
    return "all";
  })();
  const stkInitialPosting = ((): StocktakingPostingFilter => {
    const p = searchParams.get("posting");
    if (
      p === "pending" ||
      p === "applied" ||
      p === "skipped" ||
      p === "failed"
    ) {
      return p;
    }
    return "all";
  })();

  const availability = inventoryReportAvailability(tab);

  const inputClass =
    "am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 py-1.5 text-[12.5px]";

  const valueReport = useMemo(
    () =>
      buildInventoryValueReport(balances, warehouses, items, {
        warehouseId: warehouseId || undefined,
      }),
    [balances, warehouses, items, warehouseId],
  );

  const qtyRows = useMemo(() => {
    if (qtyMode === "consolidated") {
      return buildQtyPerItemConsolidated(balances, items).map((r) => ({
        key: r.key,
        itemCode: r.itemCode,
        name: locale === "ar" ? r.nameAr : r.nameEn,
        warehouse: "—",
        qty: r.totalQty,
        total: r.totalQty,
        min: r.minStock,
        status: r.status,
        search: `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.partNumber}`,
      }));
    }
    return buildQtyPerItemReport(balances, warehouses, items, {
      warehouseId: warehouseId || undefined,
    }).map((r) => ({
      key: r.key,
      itemCode: r.itemCode,
      name: locale === "ar" ? r.nameAr : r.nameEn,
      warehouse: r.warehouseCode,
      qty: r.qty,
      total: r.totalAcrossWarehouses,
      min: r.minStock,
      status: r.status,
      search: `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode} ${r.partNumber}`,
    }));
  }, [balances, warehouses, items, warehouseId, qtyMode, locale]);

  const lowRows = useMemo(
    () =>
      buildLowStockReport(balances, warehouses, items, {
        warehouseId: warehouseId || undefined,
      }),
    [balances, warehouses, items, warehouseId],
  );

  const slowRows = useMemo(() => {
    const days = Number(inactivityDays);
    return buildSlowMovingReport(balances, movements, warehouses, items, {
      period,
      inactivityDays: Number.isFinite(days) && days > 0 ? days : 30,
      warehouseId: warehouseId || undefined,
    });
  }, [
    balances,
    movements,
    warehouses,
    items,
    period,
    inactivityDays,
    warehouseId,
  ]);

  const fastRows = useMemo(
    () =>
      buildFastMovingReport(movements, balances, warehouses, items, {
        period,
        warehouseId: warehouseId || undefined,
        mode: fastMode,
      }),
    [movements, balances, warehouses, items, period, warehouseId, fastMode],
  );

  const movementRows = useMemo(
    () =>
      buildStockMovementReport(movements, warehouses, items, {
        period,
        warehouseId: warehouseId || undefined,
        type: movementType,
        referenceQuery: query,
      }),
    [movements, warehouses, items, period, warehouseId, movementType, query],
  );

  const transferRows = useMemo(
    () =>
      buildTransferReport(movements, warehouses, items, {
        period,
        warehouseId: warehouseId || undefined,
      }),
    [movements, warehouses, items, period, warehouseId],
  );

  const adjustmentRows = useMemo(
    () =>
      buildAdjustmentReport(movements, warehouses, items, {
        period,
        warehouseId: warehouseId || undefined,
        query,
      }),
    [movements, warehouses, items, period, warehouseId, query],
  );

  const purchaseReceiptRows = useMemo(
    () =>
      buildPurchaseReceiptReport({
        period,
        warehouseId: warehouseId || undefined,
        query,
      }),
    [period, warehouseId, query],
  );

  const bestRows = useMemo(() => {
    const fromIso = period.start.toISOString().slice(0, 10);
    const toIso = period.end.toISOString().slice(0, 10);
    const net = netSoldQuantityByItem({
      warehouseId: warehouseId || undefined,
      fromIso,
      toIso,
    });
    return buildBestSellingReport(items, { netSoldByItem: net });
  }, [items, period, warehouseId]);

  const q = query.trim().toLowerCase();

  const filteredCount = useMemo(() => {
    const match = (hay: string) => !q || hay.toLowerCase().includes(q);
    switch (tab) {
      case "qty-per-item":
        return qtyRows.filter((r) => match(r.search)).length;
      case "inventory-value":
        return valueReport.rows.filter((r) =>
          match(`${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode}`),
        ).length;
      case "low-stock":
        return lowRows.filter((r) =>
          match(`${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode}`),
        ).length;
      case "slow-moving":
        return slowRows.filter((r) =>
          match(`${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode}`),
        ).length;
      case "best-selling":
        return bestRows.filter((r) =>
          match(`${r.itemCode} ${r.nameEn} ${r.nameAr}`),
        ).length;
      case "fast-moving":
        return fastRows.filter((r) =>
          match(`${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode}`),
        ).length;
      case "stock-movements":
        return movementRows.length;
      case "transfers":
        return transferRows.filter((r) =>
          match(
            `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.fromWarehouseCode} ${r.toWarehouseCode}`,
          ),
        ).length;
      case "adjustments":
        return adjustmentRows.length;
      case "purchase-receipts":
        return purchaseReceiptRows.length;
      case "stocktaking":
        return 0;
      default:
        return 0;
    }
  }, [
    tab,
    q,
    qtyRows,
    valueReport.rows,
    lowRows,
    slowRows,
    bestRows,
    fastRows,
    movementRows,
    transferRows,
    adjustmentRows,
    purchaseReceiptRows,
  ]);

  const pageCount = Math.max(1, Math.ceil(filteredCount / pageSize));
  const safePage = Math.min(page, pageCount);

  function onTab(next: InventoryReportId) {
    setTab(next);
    setPage(1);
  }

  function onExport() {
    if (availability.status === "blocked") {
      toast.push(tir(locale, "ir.blocked.title"), "error");
      return;
    }
    try {
      let csv = "";
      let name = "inventory-report.csv";
      if (tab === "qty-per-item") {
        const rows = buildQtyPerItemReport(balances, warehouses, items, {
          warehouseId: warehouseId || undefined,
        });
        csv = exportQtyPerItemCsv(rows, locale);
        name = "qty-per-item.csv";
      } else if (tab === "inventory-value") {
        csv = exportInventoryValueCsv(valueReport.rows, locale);
        name = "inventory-value.csv";
      } else if (tab === "low-stock") {
        csv = exportLowStockReportCsv(lowRows, locale);
        name = "low-stock.csv";
      } else if (tab === "slow-moving") {
        csv = exportSlowMovingCsv(slowRows, locale);
        name = "slow-moving.csv";
      } else if (tab === "best-selling") {
        csv = exportBestSellingCsv(bestRows, locale);
        name = "best-selling.csv";
      } else if (tab === "fast-moving") {
        csv = exportFastMovingCsv(fastRows, locale);
        name = "fast-moving.csv";
      } else if (tab === "stock-movements") {
        csv = exportMovementReportCsv(movementRows, locale);
        name = "stock-movements.csv";
      } else if (tab === "transfers") {
        csv = exportTransferReportCsv(transferRows, locale);
        name = "transfers.csv";
      } else if (tab === "adjustments") {
        csv = exportAdjustmentReportCsv(adjustmentRows, locale);
        name = "adjustments.csv";
      } else if (tab === "purchase-receipts") {
        csv = exportPurchaseReceiptReportCsv(purchaseReceiptRows, locale);
        name = "purchase-receipts.csv";
      } else if (tab === "stocktaking") {
        csv = stkExportRef.current?.() ?? "";
        name = "stocktaking-report.csv";
      }
      if (!csv) return;
      downloadCsv(name, csv);
      toast.push(to(locale, "ops.exportSuccess"));
    } catch {
      toast.push(to(locale, "ops.saveError"), "error");
    }
  }

  function classLabel(c: SlowMovingClass): string {
    return tir(locale, `ir.class.${c}`);
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="am-text-page-title">{tir(locale, "ir.title")}</h1>
          <p className="mt-1 max-w-2xl text-[12px] text-[var(--am-text-secondary)]">
            {tir(locale, "ir.overviewNote")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter
            value={period}
            onChange={(v) => {
              setPeriod(v);
              setPage(1);
            }}
          />
          <select
            className={`${inputClass} h-9`}
            value={warehouseId}
            onChange={(e) => {
              setWarehouseId(e.target.value);
              setPage(1);
            }}
            aria-label={tir(locale, "ir.allWarehouses")}
          >
            <option value="">{tir(locale, "ir.allWarehouses")}</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {locale === "ar" ? w.nameAr : w.nameEn} ({w.code})
              </option>
            ))}
          </select>
          <button
            type="button"
            className="am-btn-secondary inline-flex h-9 items-center gap-1.5 text-[12.5px]"
            onClick={onExport}
            disabled={availability.status === "blocked"}
          >
            <Download className="size-3.5" aria-hidden />
            {tir(locale, "ir.export")}
          </button>
        </div>
      </div>

      <InventoryReportsOverview
        locale={locale}
        period={period}
        warehouseId={warehouseId}
        balances={balances}
        warehouses={warehouses}
        items={items}
        movements={movements}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[13px] font-semibold text-[var(--am-text-primary)]">
          {tir(locale, "ir.detail")}
        </h2>
      </div>

      <div
        className="flex gap-1 overflow-x-auto pb-1"
        role="tablist"
        aria-label={tir(locale, "ir.detail")}
      >
        {TABS.map((id) => {
          const blocked = inventoryReportAvailability(id).status === "blocked";
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`shrink-0 rounded-[var(--am-radius-md)] px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                tab === id
                  ? "bg-[var(--am-navy-800)] text-white"
                  : "bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-muted)]"
              }`}
              onClick={() => onTab(id)}
            >
              {tabLabel(locale, id)}
              {blocked ? " *" : ""}
            </button>
          );
        })}
      </div>

      {tab === "stocktaking" ? (
        <StocktakingReportsPanel
          locale={locale}
          period={period}
          warehouseId={warehouseId}
          onWarehouseIdChange={setWarehouseId}
          warehouses={warehouses}
          inputClass={inputClass}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          initialView={stkInitialView}
          initialKind={stkInitialKind}
          initialStatus={stkInitialStatus}
          initialVariance={stkInitialVariance}
          initialPosting={stkInitialPosting}
          exportRef={stkExportRef}
        />
      ) : null}

      {tab !== "stocktaking" ? (
      <>
      <PageSurface fill={false} className="flex flex-wrap items-end gap-2 p-3">
        <label className="min-w-[9rem] flex-1">
          <span className="mb-1 block text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tir(locale, "ir.col.warehouse")}
          </span>
          <select
            className={`${inputClass} w-full`}
            value={warehouseId}
            onChange={(e) => {
              setWarehouseId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{tir(locale, "ir.allWarehouses")}</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {locale === "ar" ? w.nameAr : w.nameEn} ({w.code})
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-[10rem] flex-[1.2]">
          <span className="mb-1 block text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tir(locale, "ir.search")}
          </span>
          <input
            className={`${inputClass} w-full`}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder={tir(locale, "ir.search")}
          />
        </label>
        {tab === "qty-per-item" ? (
          <label className="min-w-[8rem]">
            <span className="mb-1 block text-[11px] font-semibold text-[var(--am-text-secondary)]">
              {tir(locale, "ir.col.qty")}
            </span>
            <select
              className={`${inputClass} w-full`}
              value={qtyMode}
              onChange={(e) =>
                setQtyMode(e.target.value as "warehouse" | "consolidated")
              }
            >
              <option value="warehouse">{tir(locale, "ir.byWarehouse")}</option>
              <option value="consolidated">
                {tir(locale, "ir.consolidated")}
              </option>
            </select>
          </label>
        ) : null}
        {tab === "slow-moving" ? (
          <label className="min-w-[7rem]">
            <span className="mb-1 block text-[11px] font-semibold text-[var(--am-text-secondary)]">
              {tir(locale, "ir.inactivityDays")}
            </span>
            <input
              className={`${inputClass} w-full`}
              inputMode="numeric"
              value={inactivityDays}
              onChange={(e) => setInactivityDays(e.target.value)}
            />
          </label>
        ) : null}
        {tab === "fast-moving" ? (
          <label className="min-w-[8rem]">
            <span className="mb-1 block text-[11px] font-semibold text-[var(--am-text-secondary)]">
              {tir(locale, "ir.col.outbound")}
            </span>
            <select
              className={`${inputClass} w-full`}
              value={fastMode}
              onChange={(e) =>
                setFastMode(e.target.value as "issue" | "all-outbound")
              }
            >
              <option value="issue">{tir(locale, "ir.fastMode.issue")}</option>
              <option value="all-outbound">
                {tir(locale, "ir.fastMode.allOutbound")}
              </option>
            </select>
          </label>
        ) : null}
        {tab === "stock-movements" ? (
          <label className="min-w-[8rem]">
            <span className="mb-1 block text-[11px] font-semibold text-[var(--am-text-secondary)]">
              {tir(locale, "ir.col.type")}
            </span>
            <select
              className={`${inputClass} w-full`}
              value={movementType}
              onChange={(e) =>
                setMovementType(e.target.value as StockMovementType | "")
              }
            >
              <option value="">{tir(locale, "ir.type.all")}</option>
              <option value="receipt">receipt</option>
              <option value="issue">issue</option>
              <option value="transfer_out">transfer_out</option>
              <option value="transfer_in">transfer_in</option>
              <option value="adjustment">adjustment</option>
            </select>
          </label>
        ) : null}
      </PageSurface>

      {availability.status === "blocked" ? (
        <PageSurface fill={false} className="space-y-2 p-4">
          <h2 className="text-[14px] font-semibold text-[var(--am-text-primary)]">
            {tir(locale, "ir.blocked.title")}
          </h2>
          <p className="text-[13px] text-[var(--am-text-secondary)]">
            {locale === "ar" ? availability.reasonAr : availability.reasonEn}
          </p>
        </PageSurface>
      ) : (
        <PageSurface className="overflow-hidden p-0">
          {tab === "inventory-value" ? (
            <div className="border-b border-[var(--am-border-subtle)] bg-[var(--am-surface-muted)] px-3 py-2 text-[12px] text-[var(--am-text-secondary)]">
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  {tir(locale, "ir.value.basis")}:{" "}
                  {valueReport.summary.basis}
                </span>
                <span dir="ltr">
                  {formatIsoDate(valueReport.summary.calculationDate, locale)}
                </span>
                <span>{valueReport.summary.quantityBasis}</span>
                <span>{valueReport.summary.unitCostSource}</span>
                <span dir="ltr">
                  {tir(locale, "ir.value.totalUsd")}:{" "}
                  {valueReport.summary.totalValueUsd == null
                    ? "—"
                    : formatMoney(
                        valueReport.summary.totalValueUsd,
                        "USD",
                        locale,
                      )}
                </span>
                <span dir="ltr">
                  {tir(locale, "ir.value.totalEgp")}:{" "}
                  {valueReport.summary.totalValueEgp == null
                    ? "—"
                    : formatMoney(
                        valueReport.summary.totalValueEgp,
                        "EGP",
                        locale,
                      )}
                </span>
                <span>
                  {tir(locale, "ir.value.unpriced")}:{" "}
                  {valueReport.summary.unpricedLineCount}
                </span>
              </div>
              <p className="mt-1">
                {locale === "ar"
                  ? valueReport.summary.disclaimerAr
                  : valueReport.summary.disclaimerEn}
              </p>
            </div>
          ) : null}

          {filteredCount === 0 ? (
            <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
              {tir(locale, "ir.empty")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="am-table w-full min-w-[640px] text-start text-[12.5px]">
                <thead>
                  <tr>
                    {tab === "qty-per-item" ? (
                      <>
                        <th>{tir(locale, "ir.col.item")}</th>
                        <th>{tir(locale, "ir.col.warehouse")}</th>
                        <th>{tir(locale, "ir.col.qty")}</th>
                        <th>{tir(locale, "ir.col.total")}</th>
                        <th>{tir(locale, "ir.col.min")}</th>
                        <th>{tir(locale, "ir.col.status")}</th>
                      </>
                    ) : null}
                    {tab === "inventory-value" ? (
                      <>
                        <th>{tir(locale, "ir.col.item")}</th>
                        <th>{tir(locale, "ir.col.warehouse")}</th>
                        <th>{tir(locale, "ir.col.qty")}</th>
                        <th>{tir(locale, "ir.col.valueUsd")}</th>
                        <th>{tir(locale, "ir.col.valueEgp")}</th>
                      </>
                    ) : null}
                    {tab === "low-stock" ? (
                      <>
                        <th>{tir(locale, "ir.col.item")}</th>
                        <th>{tir(locale, "ir.col.warehouse")}</th>
                        <th>{tir(locale, "ir.col.qty")}</th>
                        <th>{tir(locale, "ir.col.min")}</th>
                        <th>{tir(locale, "ir.col.deficit")}</th>
                        <th>{tir(locale, "ir.col.status")}</th>
                      </>
                    ) : null}
                    {tab === "slow-moving" ? (
                      <>
                        <th>{tir(locale, "ir.col.item")}</th>
                        <th>{tir(locale, "ir.col.warehouse")}</th>
                        <th>{tir(locale, "ir.col.qty")}</th>
                        <th>{tir(locale, "ir.col.lastMove")}</th>
                        <th>{tir(locale, "ir.col.days")}</th>
                        <th>{tir(locale, "ir.col.periodQty")}</th>
                        <th>{tir(locale, "ir.col.class")}</th>
                      </>
                    ) : null}
                    {tab === "best-selling" ? (
                      <>
                        <th>#</th>
                        <th>{tir(locale, "ir.col.item")}</th>
                        <th>{tir(locale, "ir.col.netSold")}</th>
                      </>
                    ) : null}
                    {tab === "fast-moving" ? (
                      <>
                        <th>{tir(locale, "ir.col.item")}</th>
                        <th>{tir(locale, "ir.col.warehouse")}</th>
                        <th>{tir(locale, "ir.col.issue")}</th>
                        <th>{tir(locale, "ir.col.transferOut")}</th>
                        <th>{tir(locale, "ir.col.outbound")}</th>
                        <th>{tir(locale, "ir.col.avgDaily")}</th>
                      </>
                    ) : null}
                    {tab === "stock-movements" ? (
                      <>
                        <th>{tir(locale, "ir.col.date")}</th>
                        <th>{tir(locale, "ir.col.type")}</th>
                        <th>{tir(locale, "ir.col.item")}</th>
                        <th>{tir(locale, "ir.col.warehouse")}</th>
                        <th>{tir(locale, "ir.col.in")}</th>
                        <th>{tir(locale, "ir.col.out")}</th>
                        <th>{tir(locale, "ir.col.balanceAfter")}</th>
                        <th>{tir(locale, "ir.col.ref")}</th>
                      </>
                    ) : null}
                    {tab === "transfers" ? (
                      <>
                        <th>{tir(locale, "ir.col.date")}</th>
                        <th>{tir(locale, "ir.col.item")}</th>
                        <th>{tir(locale, "ir.col.from")}</th>
                        <th>{tir(locale, "ir.col.to")}</th>
                        <th>{tir(locale, "ir.col.qty")}</th>
                        <th>{tir(locale, "ir.col.xferStatus")}</th>
                      </>
                    ) : null}
                    {tab === "adjustments" ? (
                      <>
                        <th>{tir(locale, "ir.col.date")}</th>
                        <th>{tir(locale, "ir.col.item")}</th>
                        <th>{tir(locale, "ir.col.warehouse")}</th>
                        <th>{tir(locale, "ir.col.qty")}</th>
                        <th>{tir(locale, "ir.col.direction")}</th>
                        <th>{tir(locale, "ir.col.ref")}</th>
                      </>
                    ) : null}
                    {tab === "purchase-receipts" ? (
                      <>
                        <th>{tir(locale, "ir.col.receipt")}</th>
                        <th>{tir(locale, "ir.col.date")}</th>
                        <th>{tir(locale, "ir.col.po")}</th>
                        <th>{tir(locale, "ir.col.supplier")}</th>
                        <th>{tir(locale, "ir.col.warehouse")}</th>
                        <th>{tir(locale, "ir.col.lines")}</th>
                        <th>{tir(locale, "ir.col.qty")}</th>
                      </>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {tab === "qty-per-item"
                    ? pageSlice(qtyRows.filter((r) => !q || r.search.toLowerCase().includes(q)), safePage, pageSize).map((r) => (
                        <tr key={r.key}>
                          <td>
                            <div className="font-medium">{r.itemCode}</div>
                            <div className="text-[11px] text-[var(--am-text-secondary)]">
                              {r.name}
                            </div>
                          </td>
                          <td dir="ltr">{r.warehouse}</td>
                          <td dir="ltr">{r.qty}</td>
                          <td dir="ltr">{r.total}</td>
                          <td dir="ltr">{r.min}</td>
                          <td>{r.status}</td>
                        </tr>
                      ))
                    : null}
                  {tab === "inventory-value"
                    ? pageSlice(
                        valueReport.rows.filter((r) =>
                          !q ||
                          `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode}`
                            .toLowerCase()
                            .includes(q),
                        ),
                        safePage,
                        pageSize,
                      ).map((r) => (
                        <tr key={r.key}>
                          <td>
                            <div className="font-medium">{r.itemCode}</div>
                            <div className="text-[11px] text-[var(--am-text-secondary)]">
                              {locale === "ar" ? r.nameAr : r.nameEn}
                            </div>
                          </td>
                          <td dir="ltr">{r.warehouseCode}</td>
                          <td dir="ltr">{r.qty}</td>
                          <td dir="ltr">
                            {r.valueUsd == null
                              ? "—"
                              : formatMoney(r.valueUsd, "USD", locale)}
                          </td>
                          <td dir="ltr">
                            {r.valueEgp == null
                              ? "—"
                              : formatMoney(r.valueEgp, "EGP", locale)}
                          </td>
                        </tr>
                      ))
                    : null}
                  {tab === "low-stock"
                    ? pageSlice(
                        lowRows.filter(
                          (r) =>
                            !q ||
                            `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode}`
                              .toLowerCase()
                              .includes(q),
                        ),
                        safePage,
                        pageSize,
                      ).map((r) => (
                        <tr key={r.key}>
                          <td>
                            <div className="font-medium">{r.itemCode}</div>
                            <div className="text-[11px] text-[var(--am-text-secondary)]">
                              {locale === "ar" ? r.nameAr : r.nameEn}
                            </div>
                          </td>
                          <td dir="ltr">{r.warehouseCode}</td>
                          <td dir="ltr">{r.qty}</td>
                          <td dir="ltr">{r.minStock}</td>
                          <td dir="ltr">{r.deficit}</td>
                          <td>{r.status}</td>
                        </tr>
                      ))
                    : null}
                  {tab === "best-selling"
                    ? pageSlice(
                        bestRows.filter(
                          (r) =>
                            !q ||
                            `${r.itemCode} ${r.nameEn} ${r.nameAr}`
                              .toLowerCase()
                              .includes(q),
                        ),
                        safePage,
                        pageSize,
                      ).map((r) => (
                        <tr key={r.key}>
                          <td dir="ltr">{r.rank}</td>
                          <td>
                            <div className="font-medium">{r.itemCode}</div>
                            <div className="text-[11px] text-[var(--am-text-secondary)]">
                              {locale === "ar" ? r.nameAr : r.nameEn}
                            </div>
                          </td>
                          <td dir="ltr">{r.netSoldQty}</td>
                        </tr>
                      ))
                    : null}
                  {tab === "slow-moving"
                    ? pageSlice(
                        slowRows.filter(
                          (r) =>
                            !q ||
                            `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode}`
                              .toLowerCase()
                              .includes(q),
                        ),
                        safePage,
                        pageSize,
                      ).map((r) => (
                        <tr key={r.key}>
                          <td>
                            <div className="font-medium">{r.itemCode}</div>
                            <div className="text-[11px] text-[var(--am-text-secondary)]">
                              {locale === "ar" ? r.nameAr : r.nameEn}
                            </div>
                          </td>
                          <td dir="ltr">{r.warehouseCode}</td>
                          <td dir="ltr">{r.currentQty}</td>
                          <td dir="ltr">
                            {r.lastMovementAt
                              ? formatDateTime(r.lastMovementAt, locale)
                              : "—"}
                          </td>
                          <td dir="ltr">
                            {r.daysSinceLastMovement ?? "—"}
                          </td>
                          <td dir="ltr">{r.qtyMovedInPeriod}</td>
                          <td>{classLabel(r.classification)}</td>
                        </tr>
                      ))
                    : null}
                  {tab === "fast-moving"
                    ? pageSlice(
                        fastRows.filter(
                          (r) =>
                            !q ||
                            `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode}`
                              .toLowerCase()
                              .includes(q),
                        ),
                        safePage,
                        pageSize,
                      ).map((r) => (
                        <tr key={r.key}>
                          <td>
                            <div className="font-medium">{r.itemCode}</div>
                            <div className="text-[11px] text-[var(--am-text-secondary)]">
                              {locale === "ar" ? r.nameAr : r.nameEn}
                            </div>
                          </td>
                          <td dir="ltr">{r.warehouseCode}</td>
                          <td dir="ltr">{r.issueQty}</td>
                          <td dir="ltr">{r.transferOutQty}</td>
                          <td dir="ltr">{r.outboundQty}</td>
                          <td dir="ltr">{r.avgDailyOutbound.toFixed(2)}</td>
                        </tr>
                      ))
                    : null}
                  {tab === "stock-movements"
                    ? pageSlice(movementRows, safePage, pageSize).map((r) => (
                        <tr key={r.key}>
                          <td dir="ltr">
                            {formatDateTime(r.createdAt, locale)}
                          </td>
                          <td>{r.type}</td>
                          <td>{r.itemCode}</td>
                          <td dir="ltr">{r.warehouseCode}</td>
                          <td dir="ltr">
                            {r.type === "adjustment" ? "—" : r.qtyIn || "—"}
                          </td>
                          <td dir="ltr">
                            {r.type === "adjustment"
                              ? r.qty
                              : r.qtyOut || "—"}
                          </td>
                          <td dir="ltr">{r.balanceAfter ?? "—"}</td>
                          <td dir="ltr" className="max-w-[8rem] truncate">
                            {r.referenceId || r.reason || "—"}
                          </td>
                        </tr>
                      ))
                    : null}
                  {tab === "adjustments"
                    ? pageSlice(adjustmentRows, safePage, pageSize).map((r) => (
                        <tr key={r.key}>
                          <td dir="ltr">
                            {formatDateTime(r.createdAt, locale)}
                          </td>
                          <td>{r.itemCode}</td>
                          <td dir="ltr">{r.warehouseCode}</td>
                          <td dir="ltr">{r.qty}</td>
                          <td>
                            {tir(
                              locale,
                              r.direction === "increase"
                                ? "ir.dir.increase"
                                : "ir.dir.decrease",
                            )}
                          </td>
                          <td dir="ltr" className="max-w-[8rem] truncate">
                            {r.referenceId || r.reason || "—"}
                          </td>
                        </tr>
                      ))
                    : null}
                  {tab === "purchase-receipts"
                    ? pageSlice(purchaseReceiptRows, safePage, pageSize).map(
                        (r) => (
                          <tr key={r.key}>
                            <td dir="ltr">
                              <Link
                                href={r.href}
                                className="font-semibold text-[var(--am-blue-700)] hover:underline"
                              >
                                {r.receiptNumber}
                              </Link>
                            </td>
                            <td dir="ltr">
                              {formatIsoDate(r.receiptDate, locale)}
                            </td>
                            <td dir="ltr">
                              <Link
                                href={r.poHref}
                                className="text-[var(--am-blue-700)] hover:underline"
                              >
                                {r.purchaseOrderNumber}
                              </Link>
                            </td>
                            <td>
                              {locale === "ar"
                                ? r.supplierNameAr
                                : r.supplierNameEn}
                            </td>
                            <td dir="ltr">{r.warehouseCode}</td>
                            <td dir="ltr">{r.lineCount}</td>
                            <td dir="ltr">{r.totalQty}</td>
                          </tr>
                        ),
                      )
                    : null}
                  {tab === "transfers"
                    ? pageSlice(
                        transferRows.filter(
                          (r) =>
                            !q ||
                            `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.fromWarehouseCode} ${r.toWarehouseCode}`
                              .toLowerCase()
                              .includes(q),
                        ),
                        safePage,
                        pageSize,
                      ).map((r) => (
                        <tr key={r.key}>
                          <td dir="ltr">
                            {formatDateTime(r.createdAt, locale)}
                          </td>
                          <td>{r.itemCode}</td>
                          <td dir="ltr">{r.fromWarehouseCode}</td>
                          <td dir="ltr">{r.toWarehouseCode}</td>
                          <td dir="ltr">{r.qty}</td>
                          <td>
                            {r.status === "complete"
                              ? tir(locale, "ir.xfer.complete")
                              : tir(locale, "ir.xfer.incomplete")}
                          </td>
                        </tr>
                      ))
                    : null}
                </tbody>
              </table>
            </div>
          )}

          {filteredCount > 0 ? (
            <div className="border-t border-[var(--am-border-subtle)] px-2 py-2">
              <PaginationBar
                page={safePage}
                pageCount={pageCount}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={(s) => {
                  setPageSize(s);
                  setPage(1);
                }}
                label={tir(locale, "ir.pagination")}
                pageSizeLabel={tir(locale, "ir.pageSize")}
                firstLabel={tir(locale, "ir.first")}
                prevLabel={tir(locale, "ir.prev")}
                nextLabel={tir(locale, "ir.next")}
                lastLabel={tir(locale, "ir.last")}
                dir={dir}
              />
            </div>
          ) : null}
        </PageSurface>
      )}
      </>
      ) : null}

    </PageFrame>
  );
}

export function InventoryReportsWorkspace() {
  return (
    <ToastProvider>
      <Suspense fallback={null}>
        <ReportsInner />
      </Suspense>
    </ToastProvider>
  );
}
