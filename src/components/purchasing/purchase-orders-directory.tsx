"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileBarChart2,
  FileText,
  Hourglass,
  PackageCheck,
  Pencil,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";

import { CatalogKpiStrip } from "@/components/catalog/catalog-kpi-strip";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { PurchaseOrderWorkspacePanel } from "@/components/purchasing/purchase-order-workspace-panel";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { translate } from "@/i18n";
import { purchaseInvoiceErrorMessage } from "@/i18n/import-finance";
import { to, toCount, type OpsKey } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { isoDateInRange, type DateRangeValue } from "@/lib/date-range";
import { formatIsoDate, formatMoney } from "@/lib/format";
import {
  canConvertPurchaseOrderToInvoice,
  convertPurchaseOrderToInvoice,
  PurchaseInvoiceError,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import {
  outstandingQty,
  purchaseOrderTotal,
  setPurchaseOrderStatus,
  usePurchaseOrders,
  usePurchaseOrdersHydrated,
} from "@/lib/purchase-orders-store";
import {
  purchaseInvoiceDetailsHref,
  purchaseOrderDetailsHref,
} from "@/lib/record-routes";
import { useSuppliers } from "@/lib/suppliers-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type {
  PurchaseOrderRecord,
  PurchaseOrderStatus,
} from "@/types/purchase-order";
import type { SupplierRecord } from "@/types/supplier";

const PAGE_SIZES = [10, 25, 50] as const;
const PO_STATUSES: PurchaseOrderStatus[] = [
  "draft",
  "submitted",
  "approved",
  "partially_received",
  "received",
  "cancelled",
];

type DraftFilters = {
  query: string;
  supplierId: string;
  warehouseId: string;
  currency: string;
  status: string;
  period: DateRangeValue | undefined;
};

const EMPTY_FILTERS: DraftFilters = {
  query: "",
  supplierId: "all",
  warehouseId: "all",
  currency: "all",
  status: "all",
  period: undefined,
};

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function exportPurchaseOrdersCsv(
  rows: readonly PurchaseOrderRecord[],
  suppliers: readonly SupplierRecord[],
  locale: import("@/types/i18n").Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "الرقم",
          "المورد",
          "التاريخ",
          "التوريد المتوقع",
          "الحالة",
          "العملة",
          "عدد الأصناف",
          "إجمالي الكمية",
          "الإجمالي",
          "المستلم",
          "المتبقي",
        ]
      : [
          "Number",
          "Supplier",
          "Date",
          "Expected",
          "Status",
          "Currency",
          "Items",
          "Total qty",
          "Total",
          "Received",
          "Remaining",
        ];
  const lines = [headers.map(csvCell).join(",")];
  for (const o of rows) {
    const supplier = suppliers.find((s) => s.id === o.supplierId);
    const supplierName = supplier
      ? locale === "ar"
        ? supplier.nameAr
        : supplier.nameEn
      : o.supplierId;
    lines.push(
      [
        o.number,
        supplierName,
        o.orderDate,
        o.expectedDeliveryDate,
        to(locale, `po.status.${o.status}` as OpsKey),
        o.currency,
        String(o.lines.length),
        String(orderQtyTotal(o)),
        String(purchaseOrderTotal(o)),
        String(orderReceivedValue(o)),
        String(orderRemainingValue(o)),
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return lines.join("\n");
}

function orderQtyTotal(order: PurchaseOrderRecord): number {
  return order.lines.reduce((sum, line) => sum + line.quantity, 0);
}

function orderReceivedValue(order: PurchaseOrderRecord): number {
  return order.lines.reduce(
    (sum, line) => sum + line.receivedQty * line.unitPrice,
    0,
  );
}

function orderRemainingValue(order: PurchaseOrderRecord): number {
  return order.lines.reduce(
    (sum, line) => sum + outstandingQty(line) * line.unitPrice,
    0,
  );
}

function poStatusTone(status: PurchaseOrderStatus): StatusTone {
  switch (status) {
    case "draft":
      return "inventory";
    case "submitted":
      return "pending";
    case "approved":
      return "inTransit";
    case "partially_received":
      return "purchase";
    case "received":
      return "delivered";
    case "cancelled":
      return "out";
  }
}

function PurchaseOrdersInner() {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const hydrated = usePurchaseOrdersHydrated();
  const orders = usePurchaseOrders();
  usePurchaseInvoices();
  const suppliers = useSuppliers();
  const warehouses = useWarehouses();

  const [draftFilters, setDraftFilters] = useState<DraftFilters>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] =
    useState<DraftFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<(typeof PAGE_SIZES)[number]>(10);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [importNote, setImportNote] = useState(false);
  const [convertOrderId, setConvertOrderId] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);

  const filtered = useMemo(() => {
    const q = appliedFilters.query.trim().toLowerCase();
    return orders
      .filter((o) => {
        if (
          appliedFilters.period &&
          !isoDateInRange(o.orderDate, appliedFilters.period)
        ) {
          return false;
        }
        if (
          appliedFilters.status !== "all" &&
          o.status !== appliedFilters.status
        ) {
          return false;
        }
        if (
          appliedFilters.supplierId !== "all" &&
          o.supplierId !== appliedFilters.supplierId
        ) {
          return false;
        }
        if (
          appliedFilters.warehouseId !== "all" &&
          o.warehouseId !== appliedFilters.warehouseId
        ) {
          return false;
        }
        if (
          appliedFilters.currency !== "all" &&
          o.currency !== appliedFilters.currency
        ) {
          return false;
        }
        if (!q) return true;
        const supplier = suppliers.find((s) => s.id === o.supplierId);
        const lineHay = o.lines
          .map((l) => `${l.itemCode} ${l.descriptionEn} ${l.descriptionAr}`)
          .join(" ");
        return [
          o.number,
          o.referenceNumber,
          supplier?.nameEn,
          supplier?.nameAr,
          supplier?.code,
          o.status,
          o.currency,
          lineHay,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q);
      })
      .slice()
      .sort((a, b) => b.orderDate.localeCompare(a.orderDate) || b.number.localeCompare(a.number));
  }, [orders, appliedFilters, suppliers]);

  const kpis = useMemo(() => {
    const inScope = orders.filter((o) =>
      appliedFilters.period
        ? isoDateInRange(o.orderDate, appliedFilters.period)
        : true,
    );
    const by = (status: PurchaseOrderStatus) =>
      inScope.filter((o) => o.status === status).length;
    const valueByCurrency = new Map<string, number>();
    for (const o of inScope) {
      if (o.status === "cancelled") continue;
      valueByCurrency.set(
        o.currency,
        (valueByCurrency.get(o.currency) ?? 0) + purchaseOrderTotal(o),
      );
    }
    return {
      total: inScope.length,
      pending: by("draft") + by("submitted"),
      confirmed: by("approved"),
      completed: by("received"),
      inReceiving: by("partially_received"),
      valueByCurrency,
    };
  }, [orders, appliedFilters.period]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const effectiveSelectedId = useMemo(() => {
    if (selectedId && filtered.some((o) => o.id === selectedId)) {
      return selectedId;
    }
    return pageRows[0]?.id ?? filtered[0]?.id ?? null;
  }, [selectedId, filtered, pageRows]);

  const selectedOrder = useMemo(
    () =>
      effectiveSelectedId
        ? (orders.find((o) => o.id === effectiveSelectedId) ?? null)
        : null,
    [orders, effectiveSelectedId],
  );

  const fieldClass =
    "am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12.5px] text-[var(--am-text-primary)]";
  const secondaryBtn = "am-btn am-btn--secondary am-focus-ring";

  function applyFilters() {
    setAppliedFilters(draftFilters);
    setPage(1);
  }

  function resetFilters() {
    setDraftFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setPage(1);
  }

  function handleExport() {
    const csv = exportPurchaseOrdersCsv(filtered, suppliers, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-purchase-orders-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(to(locale, "po.toast.exported"));
  }

  function toggleChecked(id: string) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setSelectedId(id);
  }

  function toggleAllOnPage() {
    const ids = pageRows.map((r) => r.id);
    const allSelected = ids.every((id) => checkedIds.has(id));
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const id of ids) next.delete(id);
      } else {
        for (const id of ids) next.add(id);
      }
      return next;
    });
  }

  function confirmConvertOrder() {
    if (!convertOrderId || converting) return;
    setConverting(true);
    try {
      const invoice = convertPurchaseOrderToInvoice(convertOrderId);
      setConvertOrderId(null);
      toast.push(to(locale, "po.convertSuccess"));
      router.push(purchaseInvoiceDetailsHref(invoice.id));
    } catch (e) {
      const code =
        e instanceof PurchaseInvoiceError ? e.code : "generic";
      toast.push(
        purchaseInvoiceErrorMessage(locale, code) ||
          to(locale, "po.convertError"),
        "error",
      );
    } finally {
      setConverting(false);
    }
  }

  function cancelOrder(order: PurchaseOrderRecord) {
    try {
      setPurchaseOrderStatus(order.id, "cancelled");
      toast.push(to(locale, "ops.saveSuccess"));
    } catch {
      toast.push(to(locale, "ops.saveError"), "error");
    }
  }

  const allPageChecked =
    pageRows.length > 0 && pageRows.every((r) => checkedIds.has(r.id));

  return (
    <PageFrame className="am-page--flow am-po-page gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <nav
            className="mb-1 flex flex-wrap items-center gap-1 text-[11px] text-[var(--am-text-secondary)]"
            aria-label="Breadcrumb"
          >
            <Link
              href="/dashboard"
              className="am-focus-ring rounded-sm hover:text-[var(--am-text-primary)]"
            >
              {translate(locale, "shell.breadcrumbs.home")}
            </Link>
            <span aria-hidden>/</span>
            <span>{to(locale, "po.crumb.purchasing")}</span>
            <span aria-hidden>/</span>
            <span className="font-semibold text-[var(--am-text-primary)]">
              {to(locale, "po.title")}
            </span>
          </nav>
          <div className="flex items-center gap-2">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--am-radius-md)] bg-[color-mix(in_srgb,var(--am-blue-700)_14%,var(--am-surface-raised))] text-[var(--am-blue-700)]">
              <ShoppingCart className="size-4" aria-hidden />
            </span>
            <h1 className="am-text-page-title min-w-0">{to(locale, "po.title")}</h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={secondaryBtn}
            onClick={handleExport}
            disabled={filtered.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {to(locale, "po.export")}
          </button>
          <button
            type="button"
            className={secondaryBtn}
            onClick={() => setImportNote(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {to(locale, "po.import")}
          </button>
          <Link href="/reports/purchasing-import" className={secondaryBtn}>
            <FileBarChart2 className="size-3.5" aria-hidden />
            {to(locale, "po.reports")}
          </Link>
          <Link
            href="/purchase-invoices?create=1"
            className="am-btn am-btn--primary am-focus-ring"
          >
            {to(locale, "po.legacyCta")}
          </Link>
        </div>
      </div>

      <div
        role="status"
        className="rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_10%,var(--am-surface-raised))] px-3.5 py-3 text-[12.5px] text-[var(--am-text-primary)]"
      >
        <p className="font-semibold">{to(locale, "po.title")}</p>
        <p className="mt-1 text-[var(--am-text-secondary)]">
          {to(locale, "po.legacyBanner")}
        </p>
      </div>

      <CatalogKpiStrip
        cards={[
          {
            id: "total",
            label: to(locale, "po.kpi.total"),
            value: String(kpis.total),
            icon: ClipboardList,
            tone: "blue",
          },
          {
            id: "pending",
            label: to(locale, "po.kpi.pending"),
            value: String(kpis.pending),
            icon: Hourglass,
            tone: "navy",
          },
          {
            id: "confirmed",
            label: to(locale, "po.kpi.confirmed"),
            value: String(kpis.confirmed),
            icon: BadgeCheck,
            tone: "blue",
          },
          {
            id: "completed",
            label: to(locale, "po.kpi.completed"),
            value: String(kpis.completed),
            icon: CheckCircle2,
            tone: "green",
          },
          {
            id: "inReceiving",
            label: to(locale, "po.kpi.inReceiving"),
            value: String(kpis.inReceiving),
            icon: PackageCheck,
            tone: "orange",
          },
          {
            id: "value",
            label: to(locale, "po.kpi.purchaseValue"),
            value: hydrated
              ? (() => {
                  const entries = [...kpis.valueByCurrency.entries()]
                    .filter(
                      (entry): entry is ["USD" | "EGP", number] =>
                        entry[0] === "USD" || entry[0] === "EGP",
                    )
                    .sort((a, b) => a[0].localeCompare(b[0]));
                  if (entries.length === 0) {
                    return formatMoney(0, "USD", locale);
                  }
                  if (entries.length === 1) {
                    return formatMoney(entries[0][1], entries[0][0], locale);
                  }
                  return entries
                    .map(([ccy, amount]) => formatMoney(amount, ccy, locale))
                    .join(" · ");
                })()
              : "—",
            icon: Wallet,
            tone: "navy",
          },
        ]}
      />

      <PageSurface fill={false} className="am-po-filter-bar p-2">
        <div className="am-po-filter-bar__row">
          <div className="relative min-w-[11rem] flex-1 basis-[11rem]">
            <Search
              className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-secondary)]"
              aria-hidden
            />
            <input
              className={cn(fieldClass, "w-full min-w-0 ps-8")}
              placeholder={to(locale, "po.searchPlaceholder")}
              aria-label={to(locale, "ops.search")}
              value={draftFilters.query}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  query: e.target.value,
                }))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") applyFilters();
              }}
            />
          </div>

          <SearchableEntitySelect
            className="w-[9rem] shrink-0"
            label={to(locale, "po.filterSupplier")}
            value={draftFilters.supplierId}
            onChange={(id) =>
              setDraftFilters((prev) => ({
                ...prev,
                supplierId: id,
              }))
            }
            options={[
              { id: "all", label: to(locale, "po.filterSupplierAll") },
              ...suppliers
                .filter(
                  (s) =>
                    (s.nameEn?.trim().length ?? 0) >= 3 &&
                    (s.code?.trim().length ?? 0) >= 2,
                )
                .map((s) => ({
                  id: s.id,
                  label: locale === "ar" ? s.nameAr : s.nameEn,
                  secondary: s.code,
                  keywords: `${s.nameEn} ${s.nameAr} ${s.code}`,
                })),
            ]}
            placeholder="—"
            searchPlaceholder={to(locale, "po.supplierSearch")}
            emptyLabel={to(locale, "po.supplierEmpty")}
          />

          <SearchableEntitySelect
            className="w-[9rem] shrink-0"
            label={to(locale, "po.filterWarehouse")}
            value={draftFilters.warehouseId}
            onChange={(id) =>
              setDraftFilters((prev) => ({
                ...prev,
                warehouseId: id,
              }))
            }
            options={[
              { id: "all", label: to(locale, "po.filterWarehouseAll") },
              ...warehouses.map((w) => ({
                id: w.id,
                label: locale === "ar" ? w.nameAr : w.nameEn,
                secondary: w.code,
                keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
              })),
            ]}
            placeholder="—"
            searchPlaceholder={to(locale, "po.warehouseSearch")}
            emptyLabel={to(locale, "po.warehouseEmpty")}
          />

          <SearchableEntitySelect
            className="w-[6.5rem] shrink-0"
            label={to(locale, "po.filterCurrency")}
            value={draftFilters.currency}
            onChange={(id) =>
              setDraftFilters((prev) => ({
                ...prev,
                currency: id,
              }))
            }
            options={[
              { id: "all", label: to(locale, "po.filterCurrencyAll") },
              { id: "USD", label: "USD" },
              { id: "EGP", label: "EGP" },
            ]}
            placeholder="—"
            searchPlaceholder={
              locale === "ar" ? "بحث في العملات…" : "Search currencies…"
            }
            emptyLabel={
              locale === "ar" ? "لا توجد عملات" : "No currencies"
            }
          />

          <SearchableEntitySelect
            className="w-[7.5rem] shrink-0"
            label={to(locale, "po.filterStatus")}
            value={draftFilters.status}
            onChange={(id) =>
              setDraftFilters((prev) => ({
                ...prev,
                status: id,
              }))
            }
            options={[
              { id: "all", label: to(locale, "po.filterStatusAll") },
              ...PO_STATUSES.map((status) => ({
                id: status,
                label: to(locale, `po.status.${status}` as OpsKey),
              })),
            ]}
            placeholder="—"
            searchPlaceholder={
              locale === "ar" ? "بحث في الحالات…" : "Search statuses…"
            }
            emptyLabel={
              locale === "ar" ? "لا توجد حالات" : "No statuses found"
            }
          />

          <div className="min-w-0 shrink-0">
            <DateRangeFilter
              value={draftFilters.period}
              onChange={(period) =>
                setDraftFilters((prev) => ({ ...prev, period }))
              }
            />
          </div>

          <div className="ms-auto flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              className="am-btn am-btn--primary am-focus-ring"
              onClick={applyFilters}
            >
              {to(locale, "po.applyFilters")}
            </button>
            <button
              type="button"
              className={secondaryBtn}
              onClick={resetFilters}
            >
              <RotateCcw className="size-3.5" aria-hidden />
              {to(locale, "po.resetFilters")}
            </button>
          </div>
        </div>
      </PageSurface>

      <PageSurface fill={false} className="overflow-hidden">
        {!hydrated ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {to(locale, "ops.loading")}
          </p>
        ) : filtered.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {to(locale, "po.empty")}
          </p>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full min-w-[72rem] text-start text-[12.5px]">
                <thead className="sticky top-0 z-[1] am-table-head">
                  <tr>
                    <th className="w-10 px-3 py-2.5">
                      <input
                        type="checkbox"
                        className="size-3.5 accent-[var(--am-blue-700)]"
                        checked={allPageChecked}
                        onChange={toggleAllOnPage}
                        aria-label={to(locale, "po.selectRow")}
                      />
                    </th>
                    <th className="px-3 py-2.5">{to(locale, "po.number")}</th>
                    <th className="px-3 py-2.5">{to(locale, "po.supplier")}</th>
                    <th className="px-3 py-2.5">{to(locale, "po.date")}</th>
                    <th className="px-3 py-2.5">{to(locale, "po.expected")}</th>
                    <th className="px-3 py-2.5">{to(locale, "po.currency")}</th>
                    <th className="px-3 py-2.5 text-end">
                      {to(locale, "po.itemCount")}
                    </th>
                    <th className="px-3 py-2.5 text-end">
                      {to(locale, "po.totalQty")}
                    </th>
                    <th className="px-3 py-2.5 text-end">{to(locale, "po.total")}</th>
                    <th className="px-3 py-2.5 text-end">
                      {to(locale, "po.receivedValue")}
                    </th>
                    <th className="px-3 py-2.5 text-end">
                      {to(locale, "po.remainingValue")}
                    </th>
                    <th className="px-3 py-2.5">{to(locale, "po.status")}</th>
                    <th className="px-3 py-2.5">{to(locale, "ops.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((o) => {
                    const supplier = suppliers.find(
                      (s) => s.id === o.supplierId,
                    );
                    const selected = effectiveSelectedId === o.id;
                    const canReceive =
                      (o.status === "approved" ||
                        o.status === "partially_received") &&
                      o.lines.some((l) => outstandingQty(l) > 0);
                    const canConvert = canConvertPurchaseOrderToInvoice(o.id);
                    const canCancel =
                      o.status === "draft" ||
                      o.status === "submitted" ||
                      o.status === "approved" ||
                      o.status === "partially_received";
                    return (
                      <tr
                        key={o.id}
                        className={cn(
                          "border-t border-[var(--am-border-default)] am-transition-colors",
                          selected
                            ? "am-po-row-selected"
                            : "hover:bg-[var(--am-surface-page)]",
                        )}
                        onClick={() => setSelectedId(o.id)}
                      >
                        <td
                          className="px-3 py-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            className="size-3.5 accent-[var(--am-blue-700)]"
                            checked={checkedIds.has(o.id)}
                            onChange={() => toggleChecked(o.id)}
                            aria-label={to(locale, "po.selectRow")}
                          />
                        </td>
                        <td className="px-3 py-2 font-mono" dir="ltr">
                          <Link
                            href={purchaseOrderDetailsHref(o.id)}
                            className="font-semibold text-[var(--am-blue-700)] hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {o.number}
                          </Link>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-blue-700)_12%,var(--am-surface-page))] text-[10px] font-bold text-[var(--am-blue-700)]">
                              {(
                                (locale === "ar"
                                  ? supplier?.nameAr
                                  : supplier?.nameEn) ?? "?"
                              )
                                .trim()
                                .slice(0, 1)
                                .toUpperCase()}
                            </span>
                            <span className="truncate font-medium">
                              {supplier
                                ? locale === "ar"
                                  ? supplier.nameAr
                                  : supplier.nameEn
                                : o.supplierId}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2 tabular-nums" dir="ltr">
                          {formatIsoDate(o.orderDate, locale)}
                        </td>
                        <td className="px-3 py-2 tabular-nums" dir="ltr">
                          {o.expectedDeliveryDate
                            ? formatIsoDate(o.expectedDeliveryDate, locale)
                            : "—"}
                        </td>
                        <td className="px-3 py-2 font-semibold" dir="ltr">
                          {o.currency}
                        </td>
                        <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                          {o.lines.length}
                        </td>
                        <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                          {orderQtyTotal(o)}
                        </td>
                        <td className="px-3 py-2 text-end font-semibold tabular-nums" dir="ltr">
                          {formatMoney(
                            purchaseOrderTotal(o),
                            o.currency,
                            locale,
                          )}
                        </td>
                        <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                          {formatMoney(
                            orderReceivedValue(o),
                            o.currency,
                            locale,
                          )}
                        </td>
                        <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                          {formatMoney(
                            orderRemainingValue(o),
                            o.currency,
                            locale,
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <StatusBadge
                            label={to(
                              locale,
                              `po.status.${o.status}` as OpsKey,
                            )}
                            tone={poStatusTone(o.status)}
                          />
                        </td>
                        <td
                          className="px-3 py-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-1">
                            <Link
                              href={purchaseOrderDetailsHref(o.id)}
                              className="am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]"
                              aria-label={to(locale, "po.viewDetails")}
                              title={to(locale, "po.viewDetails")}
                            >
                              <Eye className="size-3.5" aria-hidden />
                            </Link>
                            {o.status === "draft" ? (
                              <Link
                                href={purchaseOrderDetailsHref(o.id)}
                                className="am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]"
                                aria-label={to(locale, "po.editDraft")}
                                title={to(locale, "po.editDraft")}
                              >
                                <Pencil className="size-3.5" aria-hidden />
                              </Link>
                            ) : null}
                            {canReceive ? (
                              <Link
                                href={`/goods-receipts?po=${encodeURIComponent(o.id)}`}
                                className="am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
                                aria-label={to(locale, "po.receiveGoods")}
                                title={to(locale, "po.receiveGoods")}
                              >
                                <PackageCheck
                                  className="size-3.5"
                                  aria-hidden
                                />
                              </Link>
                            ) : null}
                            {canConvert ? (
                              <button
                                type="button"
                                className="am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
                                aria-label={to(locale, "po.convertToInvoice")}
                                title={to(locale, "po.convertToInvoice")}
                                onClick={() => setConvertOrderId(o.id)}
                              >
                                <FileText className="size-3.5" aria-hidden />
                              </button>
                            ) : null}
                            {canCancel ? (
                              <button
                                type="button"
                                className="am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-danger-600)] hover:bg-[var(--am-surface-page)]"
                                aria-label={to(locale, "po.cancelOrder")}
                                title={to(locale, "po.cancelOrder")}
                                onClick={() => cancelOrder(o)}
                              >
                                <Trash2 className="size-3.5" aria-hidden />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={safePage}
              pageCount={pageCount}
              pageSize={pageSize}
              pageSizeOptions={[...PAGE_SIZES]}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size as (typeof PAGE_SIZES)[number]);
                setPage(1);
              }}
              label={toCount(locale, "po.showingRange", {
                from: filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1,
                to: Math.min(safePage * pageSize, filtered.length),
                total: filtered.length,
              })}
              pageSizeLabel={to(locale, "po.pageSize")}
              firstLabel={to(locale, "po.pagination.first")}
              prevLabel={to(locale, "po.pagination.prev")}
              nextLabel={to(locale, "po.pagination.next")}
              lastLabel={to(locale, "po.pagination.last")}
              dir={dir}
              showPageNumbers
            />
          </>
        )}
      </PageSurface>

      {selectedOrder ? (
        <PurchaseOrderWorkspacePanel
          key={selectedOrder.id}
          order={selectedOrder}
        />
      ) : null}

      <ModalDialog
        open={importNote}
        onClose={() => setImportNote(false)}
        title={to(locale, "po.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={() => setImportNote(false)}
            >
              {to(locale, "ops.cancel")}
            </button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {to(locale, "po.importUnavailable")}
        </p>
      </ModalDialog>

      <ModalDialog
        open={Boolean(convertOrderId)}
        onClose={() => {
          if (!converting) setConvertOrderId(null);
        }}
        title={to(locale, "po.convertTitle")}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
              onClick={() => setConvertOrderId(null)}
              disabled={converting}
            >
              {to(locale, "ops.cancel")}
            </button>
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white disabled:opacity-50"
              onClick={confirmConvertOrder}
              disabled={converting}
            >
              {to(locale, "po.convertToInvoice")}
            </button>
          </div>
        }
      >
        <p className="text-[12.5px] text-[var(--am-text-secondary)]">
          {to(locale, "po.convertHint")}
        </p>
        {convertOrderId ? (
          <p
            className="mt-3 font-mono text-[13px] font-semibold text-[var(--am-text-primary)]"
            dir="ltr"
          >
            {orders.find((o) => o.id === convertOrderId)?.number ??
              convertOrderId}
          </p>
        ) : null}
      </ModalDialog>
    </PageFrame>
  );
}

export function PurchaseOrdersDirectory() {
  return (
    <ToastProvider>
      <PurchaseOrdersInner />
    </ToastProvider>
  );
}
