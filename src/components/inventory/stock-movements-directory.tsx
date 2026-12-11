"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Download,
  ListOrdered,
  Search,
  SlidersHorizontal,
  Upload,
} from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { OpsKpiStrip } from "@/components/inventory/ops-kpi-strip";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { BarcodeScanButton } from "@/components/ui/barcode-scanner";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { RecordTableRow } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { to, toCount } from "@/i18n/ops";
import { cn } from "@/lib/cn";
import type { DateRangeValue } from "@/lib/date-range";
import { formatCount, formatDateTime } from "@/lib/format";
import {
  buildOperationsMovementKpis,
  withBalanceBefore,
} from "@/lib/inventory-operations";
import {
  buildStockMovementReport,
  exportMovementReportCsv,
  type MovementReportRow,
} from "@/lib/inventory-reports";
import {
  useStockMovements,
  type StockMovementType,
} from "@/lib/inventory-stock-store";
import { useItems } from "@/lib/items-store";
import { itemDetailsHref } from "@/lib/record-routes";
import { resolveMovementDocumentLink } from "@/lib/stocktaking-integration";
import { PAGE_SIZE_OPTIONS, STOCK_MOVEMENT_TONE } from "@/lib/warehouses/warehouse-ui";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

const TYPE_FILTERS: Array<StockMovementType | ""> = [
  "",
  "receipt",
  "issue",
  "transfer_out",
  "transfer_in",
  "adjustment",
];

const selectClass =
  "am-focus-ring h-9 min-w-0 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-2.5 text-[12.5px] font-medium";

function StockMovementsInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const searchParams = useSearchParams();
  const movements = useStockMovements();
  const items = useItems();
  const warehouses = useWarehouses();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const deepItem = (searchParams.get("item") ?? "").trim();
  const deepWh = (searchParams.get("warehouse") ?? "").trim();
  const deepMovement = (searchParams.get("m") ?? "").trim();
  const deepItemRecord = useMemo(() => {
    if (!deepItem) return null;
    return (
      items.find((i) => i.id === deepItem || i.itemCode === deepItem) ?? null
    );
  }, [items, deepItem]);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<StockMovementType | "">("");
  const [warehouseId, setWarehouseId] = useState(deepWh);
  const [importOpen, setImportOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(
    deepMovement || null,
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE_OPTIONS[1]);

  const kpis = useMemo(
    () => buildOperationsMovementKpis(movements, period),
    [movements, period],
  );

  const rows = useMemo(() => {
    const base = buildStockMovementReport(movements, warehouses, items, {
      period,
      warehouseId: warehouseId || undefined,
      itemId: deepItemRecord?.id,
      type: typeFilter || undefined,
      referenceQuery: deepItemRecord ? undefined : query || undefined,
    });
    const q = query.trim().toLowerCase();
    if (!q || deepItemRecord) return withBalanceBefore(base);
    const filtered = base.filter((r) => {
      const hay =
        `${r.itemId} ${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.movementId} ${r.referenceId} ${r.reason}`.toLowerCase();
      const item = items.find((i) => i.id === r.itemId);
      const oem =
        `${item?.oemNumber ?? ""} ${item?.partNumber ?? ""} ${item?.barcode ?? ""}`.toLowerCase();
      return hay.includes(q) || oem.includes(q);
    });
    return withBalanceBefore(filtered);
  }, [
    movements,
    warehouses,
    items,
    period,
    warehouseId,
    typeFilter,
    query,
    deepItemRecord,
  ]);

  const typeFilterOptions = useMemo(
    () => [
      { id: "", label: to(locale, "stock.filterTypeAll") },
      ...TYPE_FILTERS.filter(Boolean).map((t) => ({
        id: t,
        label: to(locale, `stock.type.${t}` as "stock.type.receipt"),
      })),
    ],
    [locale],
  );

  const warehouseFilterOptions = useMemo(
    () => [
      { id: "", label: to(locale, "stock.filterWarehouseAll") },
      ...warehouses.map((w) => ({
        id: w.id,
        label: locale === "ar" ? w.nameAr : w.nameEn,
        secondary: w.code,
        keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
      })),
    ],
    [warehouses, locale],
  );

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageRows = rows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const detail = rows.find((r) => r.movementId === detailId) ?? null;

  function exportCsv() {
    const csv = exportMovementReportCsv(rows, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stock-movements.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.push(to(locale, "ops.exportSuccess"));
  }

  function resetPage() {
    setPage(1);
  }

  return (
    <PageFrame className="am-page--flow gap-3 lg:gap-3.5">
      <div className="flex flex-col gap-2 sm:gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="hidden min-w-0 items-center gap-2.5 lg:flex">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--am-radius-lg)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)] ring-1 ring-[color-mix(in_srgb,var(--am-blue-700)_14%,transparent)]">
            <ListOrdered className="size-4 stroke-[1.75]" aria-hidden />
          </span>
          <h1 className="am-text-page-title truncate">
            {to(locale, "stock.movements")}
          </h1>
        </div>
        <h1 className="am-text-page-title lg:hidden">
          {to(locale, "stock.movements")}
        </h1>
        <DateRangeFilter
          value={period}
          onChange={(range) => {
            setPeriod(range);
            resetPage();
          }}
        />
      </div>

      <OpsKpiStrip
        columns={5}
        items={[
          {
            id: "total",
            label: to(locale, "stock.kpi.total"),
            value: formatCount(kpis.totalMovements, locale),
            tone: "navy",
            Icon: ListOrdered,
          },
          {
            id: "in",
            label: to(locale, "stock.kpi.in"),
            value: formatCount(kpis.qtyIn, locale),
            tone: "green",
            Icon: ArrowDownLeft,
          },
          {
            id: "out",
            label: to(locale, "stock.kpi.out"),
            value: formatCount(kpis.qtyOut, locale),
            tone: "red",
            Icon: ArrowUpRight,
          },
          {
            id: "xfer",
            label: to(locale, "stock.kpi.transfer"),
            value: formatCount(kpis.transferQty, locale),
            href: "/stock-transfers",
            tone: "blue",
            Icon: ArrowLeftRight,
          },
          {
            id: "adj",
            label: to(locale, "stock.kpi.adjust"),
            value: formatCount(kpis.adjustmentQty, locale),
            href: "/stock-adjustments",
            tone: "amber",
            Icon: SlidersHorizontal,
          },
        ]}
      />

      <PageSurface
        fill={false}
        className="min-w-0 max-w-full overflow-x-clip p-0 shadow-[var(--am-shadow-card)]"
      >
        <div className="flex flex-col gap-2.5 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-surface-page)_40%,var(--am-surface-raised))] px-3 py-3 sm:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/stock-adjustments?mode=receive"
              className="am-btn am-btn--primary am-focus-ring"
            >
              {to(locale, "stock.createReceive")}
            </Link>
            <Link
              href="/stock-adjustments?mode=issue"
              className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold hover:bg-[var(--am-surface-page)]"
            >
              {to(locale, "stock.createIssue")}
            </Link>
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
              className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold disabled:opacity-50"
              onClick={exportCsv}
              disabled={rows.length === 0}
            >
              <Download className="size-3.5" aria-hidden />
              {to(locale, "ops.export")}
            </button>
            <label className="relative min-w-0 flex-1 basis-[14rem]">
              <Search
                className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]"
                aria-hidden
              />
              <input
                type="search"
                className="am-focus-ring h-9 w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] pe-9 ps-8 text-[13px] placeholder:text-[var(--am-text-muted)]"
                placeholder={to(locale, "ops.search")}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  resetPage();
                }}
                aria-label={to(locale, "ops.search")}
              />
              <BarcodeScanButton
                className="absolute end-1 top-1/2 -translate-y-1/2 size-7"
                onDetected={(code) => {
                  setQuery(code);
                  resetPage();
                }}
              />
            </label>
            <p className="w-full text-[12px] font-medium tabular-nums text-[var(--am-text-secondary)] sm:ms-auto sm:w-auto">
              {toCount(locale, "ops.resultCount", { count: rows.length })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchableEntitySelect
              className={cn(selectClass, "flex-1 sm:flex-none sm:min-w-[10rem]")}
              label={to(locale, "stock.filterType")}
              value={typeFilter}
              onChange={(id) => {
                setTypeFilter(id as StockMovementType | "");
                resetPage();
              }}
              options={typeFilterOptions}
              searchPlaceholder={to(locale, "ops.search")}
            />
            <SearchableEntitySelect
              className={cn(selectClass, "flex-1 sm:flex-none sm:min-w-[12rem]")}
              label={to(locale, "gr.warehouse")}
              value={warehouseId}
              onChange={(id) => {
                setWarehouseId(id);
                resetPage();
              }}
              options={warehouseFilterOptions}
              searchPlaceholder={to(locale, "ops.search")}
            />
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="p-8 text-center text-[13px] text-[var(--am-text-secondary)]">
            {to(locale, "ops.empty")}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {pageRows.map((r) => (
                <MobileMovementRow
                  key={r.key}
                  row={r}
                  locale={locale}
                  onOpen={() => setDetailId(r.movementId)}
                />
              ))}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[64rem] text-start text-[12.5px]">
                <thead className="am-table-head">
                  <tr>
                    <th className="px-3 py-2.5">{to(locale, "stock.movementId")}</th>
                    <th className="px-3 py-2.5">{to(locale, "gr.date")}</th>
                    <th className="px-3 py-2.5">{to(locale, "po.status")}</th>
                    <th className="px-3 py-2.5">{to(locale, "po.item")}</th>
                    <th className="px-3 py-2.5">{to(locale, "gr.warehouse")}</th>
                    <th className="px-3 py-2.5">{to(locale, "stock.to")}</th>
                    <th className="px-3 py-2.5 text-end">
                      {to(locale, "stock.balanceBefore")}
                    </th>
                    <th className="px-3 py-2.5 text-end">
                      {to(locale, "stock.qtyIn")}
                    </th>
                    <th className="px-3 py-2.5 text-end">
                      {to(locale, "stock.qtyOut")}
                    </th>
                    <th className="px-3 py-2.5 text-end">
                      {to(locale, "stock.balanceAfter")}
                    </th>
                    <th className="px-3 py-2.5">{to(locale, "ops.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((r) => (
                    <RecordTableRow key={r.key}>
                      <td
                        className="relative z-[1] px-3 py-2.5 font-mono text-[11px]"
                        dir="ltr"
                        title={r.movementId}
                      >
                        {r.movementId.slice(0, 16)}
                        {r.movementId.length > 16 ? "…" : ""}
                      </td>
                      <td
                        className="relative z-[1] px-3 py-2.5 whitespace-nowrap"
                        dir="ltr"
                      >
                        {formatDateTime(r.createdAt, locale)}
                      </td>
                      <td className="relative z-[1] px-3 py-2.5">
                        <StatusBadge
                          label={to(
                            locale,
                            `stock.type.${r.type}` as "stock.type.receipt",
                          )}
                          tone={STOCK_MOVEMENT_TONE[r.type]}
                        />
                      </td>
                      <td className="relative z-[1] max-w-[12rem] truncate px-3 py-2.5">
                        <Link
                          href={itemDetailsHref(r.itemCode)}
                          className="am-focus-ring font-medium text-[var(--am-blue-700)] hover:underline"
                        >
                          {r.itemCode}
                        </Link>
                      </td>
                      <td className="relative z-[1] px-3 py-2.5">
                        {locale === "ar"
                          ? r.warehouseNameAr
                          : r.warehouseNameEn}
                      </td>
                      <td className="relative z-[1] px-3 py-2.5">
                        {r.toWarehouseCode ?? "—"}
                      </td>
                      <td
                        className="relative z-[1] px-3 py-2.5 text-end tabular-nums"
                        dir="ltr"
                      >
                        {r.balanceBefore ?? "—"}
                      </td>
                      <td
                        className="relative z-[1] px-3 py-2.5 text-end tabular-nums text-[var(--am-success-600)]"
                        dir="ltr"
                      >
                        {r.qtyIn || "—"}
                      </td>
                      <td
                        className="relative z-[1] px-3 py-2.5 text-end tabular-nums text-[var(--am-danger-600)]"
                        dir="ltr"
                      >
                        {r.qtyOut || "—"}
                      </td>
                      <td
                        className="relative z-[1] px-3 py-2.5 text-end font-semibold tabular-nums"
                        dir="ltr"
                      >
                        {r.balanceAfter ?? "—"}
                      </td>
                      <td className="relative z-[1] px-3 py-2.5">
                        <button
                          type="button"
                          className="am-focus-ring text-[12px] font-semibold text-[var(--am-blue-700)] hover:underline"
                          onClick={() => setDetailId(r.movementId)}
                        >
                          {to(locale, "stock.details")}
                        </button>
                      </td>
                    </RecordTableRow>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-[var(--am-border-default)] px-3 py-2.5 sm:px-4">
              <PaginationBar
                page={safePage}
                pageCount={pageCount}
                pageSize={pageSize}
                pageSizeOptions={PAGE_SIZE_OPTIONS}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
                label={toCount(locale, "ops.resultCount", {
                  count: rows.length,
                })}
                pageSizeLabel={to(locale, "po.pageSize")}
                firstLabel={locale === "ar" ? "الأولى" : "First"}
                prevLabel={locale === "ar" ? "السابق" : "Prev"}
                nextLabel={locale === "ar" ? "التالي" : "Next"}
                lastLabel={locale === "ar" ? "الأخيرة" : "Last"}
                dir={locale === "ar" ? "rtl" : "ltr"}
                showPageNumbers
              />
            </div>
          </>
        )}
      </PageSurface>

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
          {to(locale, "warehouses.importUnavailable")}
        </p>
      </ModalDialog>

      <ModalDialog
        open={Boolean(detail)}
        onClose={() => setDetailId(null)}
        title={to(locale, "stock.details")}
        size="lg"
      >
        {detail ? (
          <dl className="grid gap-3 text-[12.5px] sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "stock.movementId")}
              </dt>
              <dd className="mt-0.5 font-mono" dir="ltr">
                {detail.movementId}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "gr.date")}
              </dt>
              <dd className="mt-0.5" dir="ltr">
                {formatDateTime(detail.createdAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "po.status")}
              </dt>
              <dd className="mt-1">
                <StatusBadge
                  label={to(
                    locale,
                    `stock.type.${detail.type}` as "stock.type.receipt",
                  )}
                  tone={STOCK_MOVEMENT_TONE[detail.type]}
                />
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "po.item")}
              </dt>
              <dd className="mt-0.5">
                <Link
                  href={itemDetailsHref(detail.itemCode)}
                  className="am-focus-ring font-semibold text-[var(--am-blue-700)] hover:underline"
                >
                  {detail.itemCode}
                </Link>
                {" — "}
                {locale === "ar" ? detail.nameAr : detail.nameEn}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "gr.warehouse")}
              </dt>
              <dd className="mt-0.5">
                {locale === "ar"
                  ? detail.warehouseNameAr
                  : detail.warehouseNameEn}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "stock.to")}
              </dt>
              <dd className="mt-0.5">{detail.toWarehouseCode ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "stock.balanceBefore")}
              </dt>
              <dd className="mt-0.5 tabular-nums" dir="ltr">
                {detail.balanceBefore ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "stock.balanceAfter")}
              </dt>
              <dd className="mt-0.5 font-semibold tabular-nums" dir="ltr">
                {detail.balanceAfter ?? "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "stock.reason")}
              </dt>
              <dd className="mt-0.5">
                {[detail.reason, detail.referenceType, detail.referenceId]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </dd>
              {(() => {
                const doc = resolveMovementDocumentLink({
                  referenceType: detail.referenceType,
                  referenceId: detail.referenceId,
                  type: detail.type,
                  reason: detail.reason,
                });
                if (!doc?.href) return null;
                return (
                  <p className="mt-2">
                    <Link
                      href={doc.href}
                      className="am-focus-ring text-[12.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
                    >
                      {locale === "ar" ? doc.labelAr : doc.labelEn}
                      {" → "}
                      <span dir="ltr">{doc.id}</span>
                    </Link>
                  </p>
                );
              })()}
            </div>
          </dl>
        ) : null}
      </ModalDialog>
    </PageFrame>
  );
}

function MobileMovementRow({
  row,
  locale,
  onOpen,
}: {
  row: MovementReportRow & { balanceBefore?: number | null };
  locale: "en" | "ar";
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="am-focus-ring flex w-full flex-col gap-1.5 px-3.5 py-3 text-start hover:bg-[var(--am-surface-page)]"
        onClick={onOpen}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-semibold">
              {locale === "ar" ? row.nameAr : row.nameEn}
            </p>
            <p className="mt-0.5 font-mono text-[11px]" dir="ltr">
              {row.itemCode}
            </p>
          </div>
          <StatusBadge
            label={to(
              locale,
              `stock.type.${row.type}` as "stock.type.receipt",
            )}
            tone={STOCK_MOVEMENT_TONE[row.type]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[var(--am-text-secondary)]">
          <span dir="ltr">{formatDateTime(row.createdAt, locale)}</span>
          <span>
            {locale === "ar" ? row.warehouseNameAr : row.warehouseNameEn}
          </span>
          <span className="font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
            {row.qtyIn
              ? `+${row.qtyIn}`
              : row.qtyOut
                ? `−${row.qtyOut}`
                : row.qty}
          </span>
        </div>
      </button>
    </li>
  );
}

export function StockMovementsDirectory() {
  return (
    <ToastProvider>
      <StockMovementsInner />
    </ToastProvider>
  );
}
