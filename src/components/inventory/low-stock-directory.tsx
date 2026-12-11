"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, Download, Search, Upload } from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { OpsKpiStrip } from "@/components/inventory/ops-kpi-strip";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { BarcodeScanButton } from "@/components/ui/barcode-scanner";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import {
  RecordCardLink,
  RecordTableRow,
  StretchedRecordLink,
} from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { td } from "@/i18n/dashboard";
import { to, toCount } from "@/i18n/ops";
import { cn } from "@/lib/cn";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { formatCount } from "@/lib/format";
import {
  buildLowStockReport,
  exportLowStockReportCsv,
  type LowStockReportRow,
} from "@/lib/inventory-reports";
import {
  listStockMovements,
  useWarehouseStock,
} from "@/lib/inventory-stock-store";
import { useItems } from "@/lib/items-store";
import { itemDetailsHref } from "@/lib/record-routes";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

function lastMovementDay(
  itemId: string,
  warehouseId: string,
): string | null {
  let latest: string | null = null;
  for (const m of listStockMovements()) {
    if (m.itemId !== itemId || m.warehouseId !== warehouseId) continue;
    const day = m.createdAt.slice(0, 10);
    if (!latest || day > latest) latest = day;
  }
  return latest;
}

function LowStockDirectoryInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const items = useItems();
  const warehouses = useWarehouses();
  const balances = useWarehouseStock();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [warehouseId, setWarehouseId] = useState("");
  const [query, setQuery] = useState("");
  const [importOpen, setImportOpen] = useState(false);

  const rows = useMemo(() => {
    let list = buildLowStockReport(balances, warehouses, items, {
      warehouseId: warehouseId || undefined,
    });
    if (period) {
      list = list.filter((r) => {
        const day = lastMovementDay(r.itemId, r.warehouseId);
        if (day) return isoDateInRange(day, period);
        const item = items.find((i) => i.id === r.itemId);
        return item ? isoDateInRange(item.updatedAt, period) : false;
      });
    }
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter((r) => {
        const barcode = items.find((i) => i.id === r.itemId)?.barcode ?? "";
        const hay =
          `${r.itemCode} ${barcode} ${r.nameEn} ${r.nameAr} ${r.warehouseCode} ${r.warehouseNameEn} ${r.warehouseNameAr}`.toLowerCase();
        return hay.includes(q);
      });
    }
    return list;
  }, [balances, warehouses, items, warehouseId, period, query]);

  const outCount = rows.filter((r) => r.status === "out").length;
  const lowCount = rows.length - outCount;
  const activeWarehouses = warehouses.filter((w) => w.status === "active");

  const warehouseFilterOptions = useMemo(
    () => [
      { id: "", label: td(locale, "lowStock.allWarehouses") },
      ...activeWarehouses.map((w) => ({
        id: w.id,
        label: `${locale === "ar" ? w.nameAr : w.nameEn} (${w.code})`,
        secondary: w.code,
        keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
      })),
    ],
    [activeWarehouses, locale],
  );

  function exportCsv() {
    const csv = exportLowStockReportCsv(rows, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-low-stock-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(to(locale, "ops.exportSuccess"));
  }

  const selectClass =
    "am-focus-ring h-9 min-w-0 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-2.5 text-[12.5px] font-medium";

  return (
    <PageFrame className="am-page--flow gap-3 lg:gap-3.5">
      <div className="flex flex-col gap-2 sm:gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="hidden min-w-0 items-center gap-2.5 lg:flex">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--am-radius-lg)] bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)] ring-1 ring-[color-mix(in_srgb,var(--am-warning-600)_20%,transparent)]">
            <AlertTriangle className="size-4 stroke-[1.75]" aria-hidden />
          </span>
          <h1 className="am-text-page-title truncate">
            {td(locale, "lowStock.title")}
          </h1>
        </div>
        <h1 className="am-text-page-title lg:hidden">
          {td(locale, "lowStock.title")}
        </h1>
        <DateRangeFilter value={period} onChange={setPeriod} />
      </div>

      <OpsKpiStrip
        columns={3}
        items={[
          {
            id: "total",
            label: td(locale, "lowStock.title"),
            value: formatCount(rows.length, locale),
            tone: "amber",
            Icon: AlertTriangle,
          },
          {
            id: "low",
            label: td(locale, "lowStock.status.low"),
            value: formatCount(lowCount, locale),
            tone: "amber",
            Icon: AlertTriangle,
          },
          {
            id: "out",
            label: td(locale, "lowStock.status.out"),
            value: formatCount(outCount, locale),
            tone: "red",
            Icon: AlertTriangle,
          },
        ]}
      />

      <PageSurface
        fill={false}
        className="min-w-0 max-w-full overflow-x-clip p-0 shadow-[var(--am-shadow-card)]"
      >
        <div className="flex flex-col gap-2.5 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-surface-page)_40%,var(--am-surface-raised))] px-3 py-3 sm:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-dashed border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 text-[12.5px] font-semibold text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-raised)] hover:text-[var(--am-text-primary)]"
              onClick={() => setImportOpen(true)}
            >
              <Upload className="size-3.5" aria-hidden />
              {to(locale, "ops.import")}
            </button>
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold disabled:opacity-50 hover:bg-[var(--am-surface-page)]"
              onClick={exportCsv}
              disabled={rows.length === 0}
            >
              <Download className="size-3.5" aria-hidden />
              {to(locale, "ops.export")}
            </button>
            <Link
              href="/reports/inventory?tab=slow-moving"
              className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
            >
              {td(locale, "lowStock.slowMovingLink")}
            </Link>
            <label className="relative min-w-0 flex-1 basis-[14rem]">
              <Search
                className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]"
                aria-hidden
              />
              <input
                type="search"
                className="am-focus-ring h-9 w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] pe-9 ps-8 text-[13px] placeholder:text-[var(--am-text-muted)]"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={to(locale, "ops.search")}
                aria-label={to(locale, "ops.search")}
              />
              <BarcodeScanButton
                className="absolute end-1 top-1/2 -translate-y-1/2 size-7"
                onDetected={(code) => setQuery(code)}
              />
            </label>
            <SearchableEntitySelect
              className={cn(selectClass, "w-full sm:w-auto sm:min-w-[12rem]")}
              label={td(locale, "lowStock.col.warehouse")}
              value={warehouseId}
              onChange={setWarehouseId}
              options={warehouseFilterOptions}
              searchPlaceholder={to(locale, "ops.search")}
            />
            <p className="w-full text-[12px] font-medium tabular-nums text-[var(--am-text-secondary)] sm:ms-auto sm:w-auto">
              {toCount(locale, "ops.resultCount", { count: rows.length })}
            </p>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="p-8 text-center text-[13px] text-[var(--am-text-secondary)]">
            {locale === "ar"
              ? "لا توجد أصناف منخفضة المخزون في النطاق الحالي"
              : "No low-stock items in the current filters"}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {rows.map((row) => (
                <MobileLowStockRow key={row.key} row={row} locale={locale} />
              ))}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[40rem] text-start text-[12.5px]">
                <thead className="am-table-head">
                  <tr>
                    <th className="px-3 py-2.5">
                      {td(locale, "lowStock.col.part")}
                    </th>
                    <th className="px-3 py-2.5">
                      {td(locale, "lowStock.col.name")}
                    </th>
                    <th className="px-3 py-2.5">
                      {td(locale, "lowStock.col.warehouse")}
                    </th>
                    <th className="px-3 py-2.5">
                      {td(locale, "lowStock.col.current")}
                    </th>
                    <th className="px-3 py-2.5">
                      {td(locale, "lowStock.col.min")}
                    </th>
                    <th className="px-3 py-2.5">
                      {td(locale, "lowStock.col.deficit")}
                    </th>
                    <th className="px-3 py-2.5">
                      {td(locale, "lowStock.col.status")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <RecordTableRow key={row.key}>
                      <td className="relative z-[1] px-3 py-2.5 font-mono" dir="ltr">
                        <StretchedRecordLink
                          href={itemDetailsHref(row.itemCode)}
                          label={`${row.itemCode} — ${locale === "ar" ? row.nameAr : row.nameEn}`}
                        >
                          {row.itemCode}
                        </StretchedRecordLink>
                      </td>
                      <td className="relative z-[1] px-3 py-2.5">
                        {locale === "ar" ? row.nameAr : row.nameEn}
                      </td>
                      <td className="relative z-[1] px-3 py-2.5">
                        {locale === "ar"
                          ? row.warehouseNameAr
                          : row.warehouseNameEn}
                      </td>
                      <td
                        className={cn(
                          "relative z-[1] px-3 py-2.5 font-semibold tabular-nums",
                          row.qty <= 0
                            ? "text-[var(--am-danger-600)]"
                            : "text-[var(--am-warning-600)]",
                        )}
                        dir="ltr"
                      >
                        {row.qty}
                      </td>
                      <td
                        className="relative z-[1] px-3 py-2.5 tabular-nums"
                        dir="ltr"
                      >
                        {row.minStock}
                      </td>
                      <td
                        className="relative z-[1] px-3 py-2.5 tabular-nums"
                        dir="ltr"
                      >
                        {row.deficit}
                      </td>
                      <td className="relative z-[1] px-3 py-2.5">
                        <StatusBadge
                          label={td(
                            locale,
                            row.status === "out"
                              ? "lowStock.status.out"
                              : "lowStock.status.low",
                          )}
                          tone={row.status === "out" ? "out" : "low"}
                        />
                      </td>
                    </RecordTableRow>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </PageSurface>

      <p className="text-[11px] text-[var(--am-text-secondary)]">
        {td(locale, "lowStock.pageNote")}
      </p>

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={to(locale, "ops.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={() => setImportOpen(false)}
            >
              {to(locale, "ops.cancel")}
            </button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {td(locale, "lowStock.importUnavailable")}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

function MobileLowStockRow({
  row,
  locale,
}: {
  row: LowStockReportRow;
  locale: "en" | "ar";
}) {
  return (
    <li>
      <RecordCardLink
        href={itemDetailsHref(row.itemCode)}
        label={`${row.itemCode} — ${locale === "ar" ? row.nameAr : row.nameEn}`}
        className="px-3.5 py-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-semibold">
              {locale === "ar" ? row.nameAr : row.nameEn}
            </p>
            <p className="mt-0.5 font-mono text-[11px]" dir="ltr">
              {row.itemCode}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]">
              {locale === "ar" ? row.warehouseNameAr : row.warehouseNameEn}
            </p>
          </div>
          <StatusBadge
            label={td(
              locale,
              row.status === "out" ? "lowStock.status.out" : "lowStock.status.low",
            )}
            tone={row.status === "out" ? "out" : "low"}
          />
        </div>
        <p className="mt-1.5 text-[12.5px] font-semibold tabular-nums" dir="ltr">
          {row.qty} / {row.minStock}
        </p>
      </RecordCardLink>
    </li>
  );
}

export function LowStockDirectory() {
  return (
    <ToastProvider>
      <LowStockDirectoryInner />
    </ToastProvider>
  );
}
