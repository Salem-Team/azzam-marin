"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowLeft,
  Download,
  FileText,
  LayoutDashboard,
  Package,
  Pencil,
  Ship,
  ShoppingCart,
  Truck,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { PURCHASE_ORDERS } from "@/config/mock-dashboard";
import { findSupplierLinkedPo } from "@/config/mock-supplier-ledger";
import { td } from "@/i18n/dashboard";
import { to, type OpsKey } from "@/i18n/ops";
import { ts, type SupplierKey } from "@/i18n/suppliers";
import { postedPurchaseInvoiceOutstandingByCurrency } from "@/lib/accounts-payable";
import { cn } from "@/lib/cn";
import {
  useClientActivity,
  type ClientActivityEvent,
} from "@/lib/client-activity-store";
import {
  formatDateTime,
  formatEgp,
  formatIsoDate,
  formatMoney,
} from "@/lib/format";
import {
  getImportCostByShipmentId,
  importCostChargeTotal,
} from "@/lib/import-costs-store";
import { useGoodsReceipts } from "@/lib/goods-receipts-store";
import { useImportShipments } from "@/lib/import-shipments-store";
import { getItemById, useItems } from "@/lib/items-store";
import {
  buildPurchaseMatchLines,
  evaluateInvoiceMatch,
} from "@/lib/purchase-invoice-matching";
import {
  purchaseInvoiceTotal,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import { purchaseOrderReceivingProgress } from "@/lib/purchasing-cross-module";
import {
  outstandingQty,
  purchaseOrderLineTotal,
  purchaseOrderTotal,
  PurchaseOrderError,
  setPurchaseOrderStatus,
  updatePurchaseOrder,
  usePurchaseOrders,
} from "@/lib/purchase-orders-store";
import {
  goodsReceiptsHref,
  importShipmentsHref,
  itemDetailsHref,
  purchaseInvoiceDetailsHref,
  supplierDetailsHref,
  warehouseDetailsHref,
} from "@/lib/record-routes";
import { getSupplierById } from "@/lib/suppliers-store";
import { getWarehouseById, useWarehouses } from "@/lib/warehouses-store";
import { getCountryLabel } from "@/lib/world-countries";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { ImportCostChargeKind } from "@/types/import-cost";
import type { PurchaseInvoiceMatchState } from "@/types/purchase-invoice";
import type {
  PurchaseOrderFormValues,
  PurchaseOrderLine,
  PurchaseOrderRecord,
  PurchaseOrderStatus,
} from "@/types/purchase-order";

const LEGACY_STATUS_KEY = {
  pending: "po.status.pending",
  approved: "po.status.approved",
  inTransit: "po.status.inTransit",
  delivered: "po.status.delivered",
} as const;

type DetailTab =
  | "overview"
  | "items"
  | "receipts"
  | "import"
  | "finance"
  | "notes"
  | "attachments"
  | "activity";

const TABS: {
  id: DetailTab;
  labelKey: OpsKey;
  icon: LucideIcon;
}[] = [
  { id: "overview", labelKey: "po.tab.overview", icon: LayoutDashboard },
  { id: "items", labelKey: "po.tab.items", icon: Package },
  { id: "receipts", labelKey: "po.tab.receipts", icon: Truck },
  { id: "import", labelKey: "po.tab.import", icon: Ship },
  { id: "finance", labelKey: "po.tab.finance", icon: Wallet },
  { id: "notes", labelKey: "po.tab.notes", icon: FileText },
  { id: "attachments", labelKey: "po.tab.attachments", icon: FileText },
  { id: "activity", labelKey: "po.tab.activity", icon: Activity },
];

function poStatusTone(status: PurchaseOrderStatus): StatusTone {
  switch (status) {
    case "draft":
      return "inventory";
    case "submitted":
      return "pending";
    case "approved":
      return "approved";
    case "partially_received":
      return "pricing";
    case "received":
      return "delivered";
    case "cancelled":
      return "out";
  }
}

function poStatusKey(status: PurchaseOrderStatus): OpsKey {
  return `po.status.${status}` as OpsKey;
}

function ledgerStatusTone(
  status: "open" | "inProgress" | "partial" | "completed",
): StatusTone {
  switch (status) {
    case "open":
      return "inTransit";
    case "inProgress":
      return "pending";
    case "partial":
      return "pricing";
    case "completed":
      return "approved";
  }
}

function lineReceiveStatus(line: PurchaseOrderLine): {
  key: OpsKey;
  tone: StatusTone;
} {
  if (line.receivedQty <= 0) {
    return { key: "po.lineStatus.open", tone: "inventory" };
  }
  if (line.receivedQty >= line.quantity) {
    return { key: "po.lineStatus.complete", tone: "delivered" };
  }
  return { key: "po.lineStatus.partial", tone: "pricing" };
}

function matchStateTone(state: PurchaseInvoiceMatchState): StatusTone {
  switch (state) {
    case "matched":
      return "approved";
    case "partial":
      return "pricing";
    case "quantity_mismatch":
    case "price_mismatch":
      return "out";
    case "pending_review":
      return "pending";
  }
}

function matchStateKey(state: PurchaseInvoiceMatchState): OpsKey {
  return `po.match.${state}` as OpsKey;
}

function chargeKindKey(kind: ImportCostChargeKind): OpsKey {
  return `po.charge.${kind}` as OpsKey;
}

function exportSingleOrderCsv(
  order: PurchaseOrderRecord,
  supplierLabel: string,
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "الرقم",
          "المورد",
          "التاريخ",
          "الحالة",
          "العملة",
          "كود الصنف",
          "الكمية",
          "السعر",
          "المستلم",
          "المتبقي",
        ]
      : [
          "Number",
          "Supplier",
          "Date",
          "Status",
          "Currency",
          "Item",
          "Qty",
          "UnitPrice",
          "Received",
          "Remaining",
        ];
  const lines = [headers.join(",")];
  for (const line of order.lines) {
    lines.push(
      [
        order.number,
        supplierLabel,
        order.orderDate,
        order.status,
        order.currency,
        line.itemCode,
        String(line.quantity),
        String(line.unitPrice),
        String(line.receivedQty),
        String(outstandingQty(line)),
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
  }
  return lines.join("\n");
}

function SectionCard({
  title,
  children,
  fill = false,
}: {
  title: string;
  children: ReactNode;
  fill?: boolean;
}) {
  return (
    <PageSurface fill={fill} className="overflow-hidden !shadow-none">
      <header className="border-b border-[var(--am-border-default)] px-4 py-2.5">
        <h2 className="text-[13px] font-bold text-[var(--am-text-primary)]">
          {title}
        </h2>
      </header>
      {children}
    </PageSurface>
  );
}

function DetailRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] sm:items-center sm:gap-4">
      <dt className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
        {label}
      </dt>
      <dd
        className={cn(
          "text-[13px] font-medium text-[var(--am-text-primary)]",
          mono && "font-mono tabular-nums",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function KpiTile({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <PageSurface fill={false} className="min-w-0 p-3 !shadow-none">
      <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
        {label}
      </p>
      <p
        className="mt-1.5 text-[15px] font-semibold tabular-nums text-[var(--am-text-primary)]"
        dir="ltr"
      >
        {value}
      </p>
    </PageSurface>
  );
}

function StorePurchaseOrderPanel({ order }: { order: PurchaseOrderRecord }) {
  const { locale } = useLocale();
  const toast = useToast();
  const receipts = useGoodsReceipts();
  const items = useItems();
  const warehouses = useWarehouses();
  const shipments = useImportShipments();
  const invoices = usePurchaseInvoices();
  const activityFeed = useClientActivity();
  const [tab, setTab] = useState<DetailTab>("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<PurchaseOrderFormValues>(() => ({
    supplierId: order.supplierId,
    orderDate: order.orderDate,
    expectedDeliveryDate: order.expectedDeliveryDate,
    currency: order.currency,
    notes: order.notes,
    warehouseId: order.warehouseId,
    referenceNumber: order.referenceNumber,
    lines: order.lines.map((l) => ({
      itemId: l.itemId,
      quantity: String(l.quantity),
      unitPrice: String(l.unitPrice),
    })),
  }));

  const supplier = getSupplierById(order.supplierId);
  const warehouse = order.warehouseId
    ? getWarehouseById(order.warehouseId)
    : undefined;
  const supplierLabel = supplier
    ? locale === "ar"
      ? supplier.nameAr
      : supplier.nameEn
    : order.supplierId;

  const linkedReceipts = useMemo(
    () => receipts.filter((r) => r.purchaseOrderId === order.id),
    [receipts, order.id],
  );
  const linkedShipments = useMemo(
    () => shipments.filter((s) => s.purchaseOrderId === order.id),
    [shipments, order.id],
  );
  const linkedInvoices = useMemo(
    () => invoices.filter((i) => i.purchaseOrderId === order.id),
    [invoices, order.id],
  );

  const progress = useMemo(
    () => purchaseOrderReceivingProgress(order),
    [order],
  );
  // Reads live GR/PI stores; re-runs when this component re-renders from store hooks.
  const matchLines = buildPurchaseMatchLines(order.id);
  const orderTotal = purchaseOrderTotal(order);
  const shipmentAllocatedByItem = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of linkedShipments) {
      for (const line of s.lines) {
        if (line.allocatedUnitCost != null) {
          map.set(line.itemId, line.allocatedUnitCost);
        }
      }
    }
    return map;
  }, [linkedShipments]);

  const relatedActivity = useMemo(() => {
    const receiptIds = new Set(linkedReceipts.map((r) => r.id));
    const invoiceIds = new Set(linkedInvoices.map((i) => i.id));
    return activityFeed.filter((e) => {
      if (
        (e.entityType === "purchase_order" ||
          e.entityType === "purchase-order") &&
        (e.entityId === order.id || e.entityId === order.number)
      ) {
        return true;
      }
      if (
        (e.entityType === "goods-receipt" || e.entityType === "goods_receipt") &&
        receiptIds.has(e.entityId)
      ) {
        return true;
      }
      if (
        (e.entityType === "purchase-invoice" ||
          e.entityType === "purchase_invoice") &&
        invoiceIds.has(e.entityId)
      ) {
        return true;
      }
      if (
        (e.entityType === "import-shipment" ||
          e.entityType === "import_shipment" ||
          e.entityType === "import-cost") &&
        linkedShipments.some(
          (s) => s.id === e.entityId || s.number === e.entityId,
        )
      ) {
        return true;
      }
      return false;
    });
  }, [
    activityFeed,
    order.id,
    order.number,
    linkedReceipts,
    linkedInvoices,
    linkedShipments,
  ]);

  const canReceive =
    (order.status === "approved" || order.status === "partially_received") &&
    order.lines.some((l) => outstandingQty(l) > 0);

  function transition(next: PurchaseOrderStatus) {
    try {
      setPurchaseOrderStatus(order.id, next);
      toast.push(to(locale, "ops.saveSuccess"));
    } catch {
      toast.push(to(locale, "ops.saveError"), "error");
    }
  }

  function openEdit() {
    setEditForm({
      supplierId: order.supplierId,
      orderDate: order.orderDate,
      expectedDeliveryDate: order.expectedDeliveryDate,
      currency: order.currency,
      notes: order.notes,
      warehouseId: order.warehouseId,
      referenceNumber: order.referenceNumber,
      lines: order.lines.map((l) => ({
        itemId: l.itemId,
        quantity: String(l.quantity),
        unitPrice: String(l.unitPrice),
      })),
    });
    setEditOpen(true);
  }

  function saveEdit() {
    try {
      updatePurchaseOrder(order.id, editForm);
      toast.push(to(locale, "ops.saveSuccess"));
      setEditOpen(false);
    } catch (err) {
      toast.push(
        err instanceof PurchaseOrderError
          ? to(locale, "ops.saveError")
          : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  function exportOrder() {
    const csv = exportSingleOrderCsv(order, supplierLabel, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-${order.number}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(to(locale, "po.toast.exported"));
  }

  const actions: Array<{ status: PurchaseOrderStatus; label: OpsKey }> = [];
  if (order.status === "draft") {
    actions.push({ status: "submitted", label: "po.submit" });
    actions.push({ status: "cancelled", label: "po.cancelOrder" });
  } else if (order.status === "submitted") {
    actions.push({ status: "approved", label: "po.approve" });
    actions.push({ status: "cancelled", label: "po.cancelOrder" });
  } else if (
    order.status === "approved" ||
    order.status === "partially_received"
  ) {
    actions.push({ status: "cancelled", label: "po.cancelOrder" });
  }

  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <nav
            aria-label="Breadcrumb"
            className="mb-2 flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--am-text-secondary)]"
          >
            <Link
              href="/dashboard"
              className="am-focus-ring hover:text-[var(--am-blue-700)]"
            >
              {locale === "ar" ? "الرئيسية" : "Home"}
            </Link>
            <span aria-hidden>/</span>
            <span>{to(locale, "po.crumb.purchasing")}</span>
            <span aria-hidden>/</span>
            <Link
              href="/purchase-orders"
              className="am-focus-ring hover:text-[var(--am-blue-700)]"
            >
              {to(locale, "po.title")}
            </Link>
            <span aria-hidden>/</span>
            <span className="font-mono font-medium text-[var(--am-text-primary)]" dir="ltr">
              {order.number}
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/purchase-orders"
              className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            >
              <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
              {td(locale, "po.viewAll")}
            </Link>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h1
              className="am-text-page-title font-mono tracking-tight"
              dir="ltr"
            >
              {order.number}
            </h1>
            <StatusBadge
              label={to(locale, poStatusKey(order.status))}
              tone={poStatusTone(order.status)}
              className="px-2.5"
            />
          </div>
          <p className="mt-1 text-[13px] text-[var(--am-text-secondary)]">
            {supplier ? (
              <Link
                href={supplierDetailsHref(supplier.id)}
                className="font-semibold text-[var(--am-blue-700)] hover:underline"
              >
                {supplierLabel}
              </Link>
            ) : (
              <span className="font-semibold">{supplierLabel}</span>
            )}
            <span className="mx-1.5 text-[var(--am-border-strong)]" aria-hidden>
              ·
            </span>
            <span dir="ltr">{formatIsoDate(order.orderDate, locale)}</span>
            {order.expectedDeliveryDate ? (
              <>
                <span className="mx-1.5 text-[var(--am-border-strong)]" aria-hidden>
                  ·
                </span>
                <span dir="ltr">
                  {to(locale, "po.expected")}:{" "}
                  {formatIsoDate(order.expectedDeliveryDate, locale)}
                </span>
              </>
            ) : null}
          </p>
          <p className="mt-1 text-[11.5px] text-[var(--am-text-secondary)]">
            {to(locale, "po.commitmentNote")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {order.status === "draft" ? (
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
              onClick={openEdit}
            >
              <Pencil className="size-3.5" aria-hidden />
              {to(locale, "po.editDraft")}
            </button>
          ) : null}
          {canReceive ? (
            <Link
              href={goodsReceiptsHref({ po: order.id })}
              className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white hover:bg-[var(--am-blue-600)]"
            >
              {to(locale, "po.receiveGoods")}
            </Link>
          ) : null}
          {actions.map((a) => (
            <button
              key={a.status}
              type="button"
              className={
                a.status === "cancelled"
                  ? "am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] border border-[var(--am-danger-600)] px-3 text-[12.5px] font-semibold text-[var(--am-danger-600)]"
                  : "am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white hover:bg-[var(--am-blue-600)]"
              }
              onClick={() => transition(a.status)}
            >
              {to(locale, a.label)}
            </button>
          ))}
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={exportOrder}
          >
            <Download className="size-3.5" aria-hidden />
            {to(locale, "po.exportOrder")}
          </button>
        </div>
      </div>

      <div>
        <p className="mb-2 text-[12px] font-semibold text-[var(--am-text-secondary)]">
          {to(locale, "po.financialSummary")}
        </p>
        <div className="am-kpi-grid">
          <KpiTile
            label={to(locale, "po.subtotal")}
            value={formatMoney(orderTotal, order.currency, locale)}
          />
          <KpiTile
            label={to(locale, "po.grandTotal")}
            value={formatMoney(orderTotal, order.currency, locale)}
          />
          <KpiTile
            label={to(locale, "po.receivedValue")}
            value={formatMoney(progress.receivedValue, order.currency, locale)}
          />
          <KpiTile
            label={to(locale, "po.remainingValue")}
            value={formatMoney(progress.remainingValue, order.currency, locale)}
          />
          <KpiTile
            label={to(locale, "po.receivingProgress")}
            value={`${progress.pct}% (${progress.receivedQty}/${progress.orderedQty})`}
          />
          <KpiTile label={to(locale, "po.currency")} value={order.currency} />
        </div>
        {progress.orderedQty > 0 ? (
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]"
            role="progressbar"
            aria-valuenow={progress.pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={to(locale, "po.receivingProgress")}
          >
            <div
              className="h-full rounded-full bg-[var(--am-blue-700)] transition-[width] duration-300"
              style={{ width: `${progress.pct}%` }}
            />
          </div>
        ) : null}
      </div>

      <PageSurface fill className="flex min-h-0 flex-col overflow-hidden !shadow-none">
        <div
          role="tablist"
          aria-label={to(locale, "po.title")}
          className="flex shrink-0 gap-0.5 overflow-x-auto border-b border-[var(--am-border-default)] px-2"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={cn(
                  "am-focus-ring inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-[12.5px] font-semibold",
                  active
                    ? "border-[var(--am-blue-700)] text-[var(--am-blue-700)]"
                    : "border-transparent text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
                )}
                onClick={() => setTab(t.id)}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden />
                {to(locale, t.labelKey)}
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          {tab === "overview" ? (
            <div className="grid gap-3 xl:grid-cols-2">
              <SectionCard title={to(locale, "po.orderInfo")}>
                <dl className="divide-y divide-[var(--am-border-default)]">
                  <DetailRow
                    label={to(locale, "po.number")}
                    value={order.number}
                    mono
                  />
                  <DetailRow
                    label={to(locale, "po.date")}
                    value={formatIsoDate(order.orderDate, locale)}
                    mono
                  />
                  <DetailRow
                    label={to(locale, "po.expected")}
                    value={
                      order.expectedDeliveryDate
                        ? formatIsoDate(order.expectedDeliveryDate, locale)
                        : "—"
                    }
                    mono
                  />
                  <DetailRow
                    label={to(locale, "po.currency")}
                    value={order.currency}
                    mono
                  />
                  <DetailRow
                    label={to(locale, "po.fxSnapshot")}
                    value={
                      order.exchangeRateEgpPerUsd != null
                        ? String(order.exchangeRateEgpPerUsd)
                        : "—"
                    }
                    mono
                  />
                  <DetailRow
                    label={to(locale, "po.reference")}
                    value={order.referenceNumber || "—"}
                    mono
                  />
                  <DetailRow
                    label={to(locale, "po.createdBy")}
                    value={
                      locale === "ar"
                        ? order.createdByNameAr ||
                          order.createdByNameEn ||
                          "—"
                        : order.createdByNameEn ||
                          order.createdByNameAr ||
                          "—"
                    }
                  />
                  <DetailRow
                    label={to(locale, "po.updatedAt")}
                    value={
                      <span dir="ltr">
                        {formatDateTime(order.updatedAt, locale)}
                      </span>
                    }
                  />
                </dl>
              </SectionCard>

              <div className="grid gap-3 content-start">
                <SectionCard title={to(locale, "po.supplier")}>
                  {supplier ? (
                    <dl className="divide-y divide-[var(--am-border-default)]">
                      <DetailRow
                        label={to(locale, "po.supplier")}
                        value={
                          <Link
                            href={supplierDetailsHref(supplier.id)}
                            className="text-[var(--am-blue-700)] hover:underline"
                          >
                            {supplierLabel}
                          </Link>
                        }
                      />
                      <DetailRow
                        label={to(locale, "po.supplierCode")}
                        value={supplier.code}
                        mono
                      />
                      <DetailRow
                        label={to(locale, "po.supplierCountry")}
                        value={
                          supplier.countryCode
                            ? getCountryLabel(supplier.countryCode, locale)
                            : "—"
                        }
                      />
                      <DetailRow
                        label={to(locale, "po.supplierPhone")}
                        value={supplier.phone || "—"}
                        mono
                      />
                      <DetailRow
                        label={to(locale, "po.supplierEmail")}
                        value={supplier.email || "—"}
                        mono
                      />
                      <DetailRow
                        label={to(locale, "po.supplierWhatsapp")}
                        value={supplier.whatsapp || "—"}
                        mono
                      />
                      <DetailRow
                        label={to(locale, "po.supplierBalance")}
                        value={
                          <span dir="ltr">
                            {(() => {
                              const ap =
                                postedPurchaseInvoiceOutstandingByCurrency(
                                  supplier.id,
                                );
                              const parts = [
                                ap.USD > 0.009
                                  ? formatMoney(ap.USD, "USD", locale)
                                  : null,
                                ap.EGP > 0.009
                                  ? formatMoney(ap.EGP, "EGP", locale)
                                  : null,
                              ].filter(Boolean);
                              return parts.length > 0
                                ? parts.join(" · ")
                                : formatMoney(0, "USD", locale);
                            })()}
                          </span>
                        }
                      />
                    </dl>
                  ) : (
                    <p className="px-4 py-6 text-[12.5px] text-[var(--am-text-secondary)]">
                      {order.supplierId}
                    </p>
                  )}
                  <p className="border-t border-[var(--am-border-default)] px-4 py-2.5 text-[11.5px] text-[var(--am-text-secondary)]">
                    {to(locale, "po.supplierBalanceNote")}
                  </p>
                </SectionCard>

                <SectionCard title={to(locale, "po.warehouse")}>
                  <dl className="divide-y divide-[var(--am-border-default)]">
                    <DetailRow
                      label={to(locale, "po.warehouse")}
                      value={
                        warehouse ? (
                          <Link
                            href={warehouseDetailsHref(warehouse.id)}
                            className="text-[var(--am-blue-700)] hover:underline"
                          >
                            {locale === "ar"
                              ? warehouse.nameAr
                              : warehouse.nameEn}
                          </Link>
                        ) : (
                          order.warehouseId || "—"
                        )
                      }
                    />
                  </dl>
                </SectionCard>

                <SectionCard title={to(locale, "po.related")}>
                  <ul className="divide-y divide-[var(--am-border-default)] text-[12.5px]">
                    <li className="flex justify-between gap-2 px-4 py-2.5">
                      <span className="text-[var(--am-text-secondary)]">
                        {to(locale, "po.receipts")}
                      </span>
                      <button
                        type="button"
                        className="font-semibold text-[var(--am-blue-700)] hover:underline"
                        onClick={() => setTab("receipts")}
                      >
                        {linkedReceipts.length}
                      </button>
                    </li>
                    <li className="flex justify-between gap-2 px-4 py-2.5">
                      <span className="text-[var(--am-text-secondary)]">
                        {to(locale, "po.linkedShipments")}
                      </span>
                      <button
                        type="button"
                        className="font-semibold text-[var(--am-blue-700)] hover:underline"
                        onClick={() => setTab("import")}
                      >
                        {linkedShipments.length}
                      </button>
                    </li>
                    <li className="flex justify-between gap-2 px-4 py-2.5">
                      <span className="text-[var(--am-text-secondary)]">
                        {to(locale, "po.purchaseInvoices")}
                      </span>
                      <button
                        type="button"
                        className="font-semibold text-[var(--am-blue-700)] hover:underline"
                        onClick={() => setTab("finance")}
                      >
                        {linkedInvoices.length}
                      </button>
                    </li>
                    <li className="flex flex-wrap gap-3 px-4 py-2.5 text-[12px]">
                      <Link
                        href="/purchase-invoices"
                        className="font-semibold text-[var(--am-blue-700)] hover:underline"
                      >
                        {to(locale, "po.link.purchaseInvoices")}
                      </Link>
                      <Link
                        href="/supplier-balances"
                        className="font-semibold text-[var(--am-blue-700)] hover:underline"
                      >
                        {to(locale, "po.link.supplierBalances")}
                      </Link>
                      <Link
                        href="/import-costs"
                        className="font-semibold text-[var(--am-blue-700)] hover:underline"
                      >
                        {to(locale, "po.link.importCosts")}
                      </Link>
                    </li>
                  </ul>
                </SectionCard>
              </div>
            </div>
          ) : null}

          {tab === "items" ? (
            <SectionCard title={to(locale, "po.tab.items")} fill>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[64rem] text-start text-[12.5px]">
                  <thead className="bg-[var(--am-surface-page)] text-[11px] font-semibold text-[var(--am-text-secondary)]">
                    <tr>
                      <th className="px-3 py-2.5">{to(locale, "po.itemCode")}</th>
                      <th className="px-3 py-2.5">{to(locale, "po.itemName")}</th>
                      <th className="px-3 py-2.5">{to(locale, "po.manufacturer")}</th>
                      <th className="px-3 py-2.5">{to(locale, "po.oem")}</th>
                      <th className="px-3 py-2.5">{to(locale, "po.partNumber")}</th>
                      <th className="px-3 py-2.5 text-end">{to(locale, "po.qty")}</th>
                      <th className="px-3 py-2.5 text-end">
                        {to(locale, "po.purchasePrice")}
                      </th>
                      <th className="px-3 py-2.5 text-end">
                        {to(locale, "po.lineTotal")}
                      </th>
                      <th className="px-3 py-2.5 text-end">
                        {to(locale, "po.allocatedUnitCost")}
                      </th>
                      <th className="px-3 py-2.5 text-end">
                        {to(locale, "po.lastLandedCost")}
                      </th>
                      <th className="px-3 py-2.5 text-end">
                        {to(locale, "po.received")}
                      </th>
                      <th className="px-3 py-2.5 text-end">
                        {to(locale, "po.outstanding")}
                      </th>
                      <th className="px-3 py-2.5">{to(locale, "po.lineStatus")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.lines.map((line) => {
                      const catalogItem = getItemById(line.itemId);
                      const status = lineReceiveStatus(line);
                      const allocated = shipmentAllocatedByItem.get(line.itemId);
                      const landedRelated =
                        catalogItem?.lastLandedShipmentId != null &&
                        linkedShipments.some(
                          (s) => s.id === catalogItem.lastLandedShipmentId,
                        );
                      return (
                        <tr
                          key={line.id}
                          className="border-t border-[var(--am-border-default)]"
                        >
                          <td className="px-3 py-2.5 font-mono text-[11px]" dir="ltr">
                            {catalogItem ? (
                              <Link
                                href={itemDetailsHref(catalogItem.itemCode)}
                                className="text-[var(--am-blue-700)] hover:underline"
                              >
                                {line.itemCode}
                              </Link>
                            ) : (
                              line.itemCode
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-semibold">
                            {locale === "ar"
                              ? line.descriptionAr
                              : line.descriptionEn}
                          </td>
                          <td className="px-3 py-2.5 text-[var(--am-text-secondary)]">
                            {catalogItem?.manufacturer || "—"}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px]" dir="ltr">
                            {catalogItem?.oemNumber || "—"}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px]" dir="ltr">
                            {catalogItem?.partNumber || "—"}
                          </td>
                          <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                            {line.quantity}
                          </td>
                          <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                            {formatMoney(line.unitPrice, order.currency, locale)}
                          </td>
                          <td className="px-3 py-2.5 text-end font-semibold tabular-nums" dir="ltr">
                            {formatMoney(
                              purchaseOrderLineTotal(line),
                              order.currency,
                              locale,
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                            {allocated != null
                              ? formatMoney(allocated, "USD", locale)
                              : "—"}
                          </td>
                          <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                            {landedRelated &&
                            catalogItem?.lastLandedCostUsd != null
                              ? formatMoney(
                                  catalogItem.lastLandedCostUsd,
                                  "USD",
                                  locale,
                                )
                              : "—"}
                          </td>
                          <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                            {line.receivedQty}
                          </td>
                          <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                            {outstandingQty(line)}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusBadge
                              label={to(locale, status.key)}
                              tone={status.tone}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-[var(--am-border-default)] px-4 py-2.5 text-[11.5px] text-[var(--am-text-secondary)]">
                {to(locale, "po.landedHint")}
              </p>
            </SectionCard>
          ) : null}

          {tab === "receipts" ? (
            <SectionCard title={to(locale, "po.receipts")}>
              {linkedReceipts.length === 0 ? (
                <p className="px-4 py-8 text-center text-[12.5px] text-[var(--am-text-secondary)]">
                  {to(locale, "po.receiptsEmpty")}
                </p>
              ) : (
                <ul className="divide-y divide-[var(--am-border-default)]">
                  {linkedReceipts.map((r) => {
                    const wh = getWarehouseById(r.warehouseId);
                    const qty = r.lines.reduce((s, l) => s + l.quantity, 0);
                    return (
                      <li
                        key={r.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12.5px]"
                      >
                        <div className="min-w-0">
                          <p className="font-mono font-semibold" dir="ltr">
                            {r.number}
                          </p>
                          <p className="text-[var(--am-text-secondary)]">
                            {wh
                              ? locale === "ar"
                                ? wh.nameAr
                                : wh.nameEn
                              : r.warehouseId}{" "}
                            · {formatIsoDate(r.receiptDate, locale)} · {qty}{" "}
                            {to(locale, "po.qty")}
                          </p>
                        </div>
                        <Link
                          href={goodsReceiptsHref({
                            po: order.id,
                            highlight: r.id,
                          })}
                          className="font-semibold text-[var(--am-blue-700)] hover:underline"
                        >
                          {to(locale, "po.viewReceipt")}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </SectionCard>
          ) : null}

          {tab === "import" ? (
            <div className="grid gap-3">
              <SectionCard title={to(locale, "po.linkedShipments")}>
                {linkedShipments.length === 0 ? (
                  <p className="px-4 py-8 text-center text-[12.5px] text-[var(--am-text-secondary)]">
                    {to(locale, "po.shipmentsEmpty")}
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--am-border-default)]">
                    {linkedShipments.map((s) => {
                      const cost = getImportCostByShipmentId(s.id);
                      const goodsValue = s.lines.reduce(
                        (sum, l) => sum + l.quantity * l.unitCost,
                        0,
                      );
                      const chargeTotal = cost
                        ? importCostChargeTotal(cost)
                        : 0;
                      return (
                        <li key={s.id} className="px-4 py-3 text-[12.5px]">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <Link
                                href={importShipmentsHref({
                                  shipment: s.id,
                                  po: order.id,
                                })}
                                className="font-mono font-semibold text-[var(--am-blue-700)] hover:underline"
                                dir="ltr"
                              >
                                {s.number}
                              </Link>
                              <p className="mt-0.5 text-[var(--am-text-secondary)]">
                                {s.status}
                                {s.container.containerNumber
                                  ? ` · ${s.container.containerNumber}`
                                  : ""}
                              </p>
                              <dl className="mt-2 grid gap-1 text-[11.5px] text-[var(--am-text-secondary)] sm:grid-cols-2">
                                <div>
                                  <span className="font-semibold">
                                    {to(locale, "po.vessel")}:{" "}
                                  </span>
                                  {s.container.vesselName || "—"}
                                </div>
                                <div>
                                  <span className="font-semibold">
                                    {to(locale, "po.bol")}:{" "}
                                  </span>
                                  <span dir="ltr">
                                    {s.container.billOfLading || "—"}
                                  </span>
                                </div>
                                <div>
                                  <span className="font-semibold">
                                    {to(locale, "po.seal")}:{" "}
                                  </span>
                                  <span dir="ltr">
                                    {s.container.sealNumber || "—"}
                                  </span>
                                </div>
                                <div>
                                  <span className="font-semibold">
                                    {to(locale, "po.expected")}:{" "}
                                  </span>
                                  <span dir="ltr">
                                    {s.expectedArrivalDate
                                      ? formatIsoDate(
                                          s.expectedArrivalDate,
                                          locale,
                                        )
                                      : "—"}
                                  </span>
                                </div>
                                <div>
                                  <span className="font-semibold">
                                    {to(locale, "po.goodsValue")}:{" "}
                                  </span>
                                  <span dir="ltr">
                                    {formatMoney(goodsValue, "USD", locale)}
                                  </span>
                                </div>
                                <div>
                                  {s.stockPostedAt
                                    ? to(locale, "po.shipmentStockPosted")
                                    : to(locale, "po.shipmentInTransit")}
                                </div>
                              </dl>
                              {cost && cost.charges.length > 0 ? (
                                <div className="mt-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2">
                                  <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                                    {to(locale, "po.importCharges")}
                                  </p>
                                  <ul className="mt-1 space-y-0.5 text-[11.5px]">
                                    {cost.charges.map((c) => (
                                      <li
                                        key={c.id}
                                        className="flex justify-between gap-2"
                                      >
                                        <span>
                                          {to(locale, chargeKindKey(c.kind))}
                                        </span>
                                        <span dir="ltr" className="tabular-nums">
                                          {formatMoney(c.amount, "USD", locale)}
                                        </span>
                                      </li>
                                    ))}
                                    <li className="flex justify-between gap-2 border-t border-[var(--am-border-default)] pt-1 font-semibold">
                                      <span>{to(locale, "po.grandTotal")}</span>
                                      <span dir="ltr" className="tabular-nums">
                                        {formatMoney(
                                          chargeTotal,
                                          "USD",
                                          locale,
                                        )}
                                      </span>
                                    </li>
                                  </ul>
                                  <p className="mt-1.5 text-[11px] text-[var(--am-text-secondary)]">
                                    {to(locale, "po.allocationStatus")}:{" "}
                                    <span dir="ltr">
                                      {cost.catalogCostAppliedAt
                                        ? formatDateTime(
                                            cost.catalogCostAppliedAt,
                                            locale,
                                          )
                                        : cost.allocatedAt
                                          ? formatDateTime(
                                              cost.allocatedAt,
                                              locale,
                                            )
                                          : "—"}
                                    </span>
                                  </p>
                                </div>
                              ) : null}
                            </div>
                            <Link
                              href="/import-costs"
                              className="text-[12px] font-semibold text-[var(--am-blue-700)] hover:underline"
                            >
                              {to(locale, "po.link.importCosts")}
                            </Link>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </SectionCard>
              <p className="text-[11.5px] text-[var(--am-text-secondary)]">
                {to(locale, "po.landedHint")}
              </p>
            </div>
          ) : null}

          {tab === "finance" ? (
            <div className="grid gap-3">
              <SectionCard title={to(locale, "po.purchaseInvoices")}>
                {linkedInvoices.length === 0 ? (
                  <div className="px-4 py-8 text-center">
                    <p className="text-[12.5px] text-[var(--am-text-secondary)]">
                      {to(locale, "po.invoicesEmpty")}
                    </p>
                    <Link
                      href="/purchase-invoices"
                      className="mt-2 inline-block text-[12.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
                    >
                      {to(locale, "po.link.purchaseInvoices")}
                    </Link>
                  </div>
                ) : (
                  <ul className="divide-y divide-[var(--am-border-default)]">
                    {linkedInvoices.map((inv) => {
                      const total = purchaseInvoiceTotal(inv);
                      const outstanding =
                        inv.status === "posted" ? inv.outstandingAmount : 0;
                      const paid =
                        inv.status === "posted"
                          ? Math.max(0, total - inv.outstandingAmount)
                          : 0;
                      const match = evaluateInvoiceMatch(inv);
                      return (
                        <li
                          key={inv.id}
                          className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-[12.5px]"
                        >
                          <div className="min-w-0">
                            <Link
                              href={purchaseInvoiceDetailsHref(inv.id)}
                              className="font-mono font-semibold text-[var(--am-blue-700)] hover:underline"
                              dir="ltr"
                            >
                              {inv.number}
                            </Link>
                            <p className="mt-0.5 text-[var(--am-text-secondary)]">
                              {inv.status} ·{" "}
                              <span dir="ltr">
                                {formatIsoDate(inv.invoiceDate, locale)}
                              </span>{" "}
                              ·{" "}
                              <span dir="ltr">
                                {formatMoney(total, inv.currency, locale)}
                              </span>
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]">
                              {to(locale, "po.invoicePaid")}:{" "}
                              <span dir="ltr">
                                {inv.status === "posted"
                                  ? formatMoney(paid, inv.currency, locale)
                                  : "—"}
                              </span>
                              {" · "}
                              {to(locale, "po.invoiceOutstanding")}:{" "}
                              <span dir="ltr">
                                {inv.status === "posted"
                                  ? formatMoney(
                                      outstanding,
                                      inv.currency,
                                      locale,
                                    )
                                  : "—"}
                              </span>
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge
                              label={inv.status}
                              tone={
                                inv.status === "posted"
                                  ? "approved"
                                  : inv.status === "void"
                                    ? "out"
                                    : "pending"
                              }
                            />
                            <StatusBadge
                              label={to(locale, matchStateKey(match))}
                              tone={matchStateTone(match)}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <p className="border-t border-[var(--am-border-default)] px-4 py-2.5 text-[11.5px] text-[var(--am-text-secondary)]">
                  {to(locale, "po.commitmentNote")}
                </p>
              </SectionCard>

              <SectionCard title={to(locale, "po.threeWayMatch")}>
                {matchLines.length === 0 ? (
                  <p className="px-4 py-8 text-center text-[12.5px] text-[var(--am-text-secondary)]">
                    {to(locale, "po.invoicesEmpty")}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[48rem] text-start text-[12.5px]">
                      <thead className="bg-[var(--am-surface-page)] text-[11px] font-semibold text-[var(--am-text-secondary)]">
                        <tr>
                          <th className="px-3 py-2.5">
                            {to(locale, "po.itemCode")}
                          </th>
                          <th className="px-3 py-2.5 text-end">
                            {to(locale, "po.match.ordered")}
                          </th>
                          <th className="px-3 py-2.5 text-end">
                            {to(locale, "po.match.received")}
                          </th>
                          <th className="px-3 py-2.5 text-end">
                            {to(locale, "po.match.invoiced")}
                          </th>
                          <th className="px-3 py-2.5 text-end">
                            {to(locale, "po.match.invoiceable")}
                          </th>
                          <th className="px-3 py-2.5 text-end">
                            {to(locale, "po.match.poPrice")}
                          </th>
                          <th className="px-3 py-2.5 text-end">
                            {to(locale, "po.match.invoicePrice")}
                          </th>
                          <th className="px-3 py-2.5 text-end">
                            {to(locale, "po.match.variance")}
                          </th>
                          <th className="px-3 py-2.5">
                            {to(locale, "po.match.state")}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {matchLines.map((m) => (
                          <tr
                            key={m.itemId}
                            className="border-t border-[var(--am-border-default)]"
                          >
                            <td
                              className="px-3 py-2.5 font-mono text-[11px]"
                              dir="ltr"
                            >
                              {m.itemCode}
                            </td>
                            <td
                              className="px-3 py-2.5 text-end tabular-nums"
                              dir="ltr"
                            >
                              {m.orderedQty}
                            </td>
                            <td
                              className="px-3 py-2.5 text-end tabular-nums"
                              dir="ltr"
                            >
                              {m.receivedQty}
                            </td>
                            <td
                              className="px-3 py-2.5 text-end tabular-nums"
                              dir="ltr"
                            >
                              {m.invoicedQty}
                            </td>
                            <td
                              className="px-3 py-2.5 text-end tabular-nums"
                              dir="ltr"
                            >
                              {m.remainingInvoiceableQty}
                            </td>
                            <td
                              className="px-3 py-2.5 text-end tabular-nums"
                              dir="ltr"
                            >
                              {formatMoney(
                                m.poUnitPrice,
                                order.currency,
                                locale,
                              )}
                            </td>
                            <td
                              className="px-3 py-2.5 text-end tabular-nums"
                              dir="ltr"
                            >
                              {m.lastInvoiceUnitPrice != null
                                ? formatMoney(
                                    m.lastInvoiceUnitPrice,
                                    order.currency,
                                    locale,
                                  )
                                : "—"}
                            </td>
                            <td
                              className="px-3 py-2.5 text-end tabular-nums"
                              dir="ltr"
                            >
                              {m.priceVariance != null
                                ? formatMoney(
                                    m.priceVariance,
                                    order.currency,
                                    locale,
                                  )
                                : "—"}
                            </td>
                            <td className="px-3 py-2.5">
                              <StatusBadge
                                label={to(locale, matchStateKey(m.matchState))}
                                tone={matchStateTone(m.matchState)}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </SectionCard>

              <SectionCard title={to(locale, "po.financeLinks")}>
                <ul className="flex flex-wrap gap-3 px-4 py-3 text-[12.5px]">
                  <li>
                    <Link
                      href="/purchase-invoices"
                      className="font-semibold text-[var(--am-blue-700)] hover:underline"
                    >
                      {to(locale, "po.link.purchaseInvoices")}
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/supplier-balances"
                      className="font-semibold text-[var(--am-blue-700)] hover:underline"
                    >
                      {to(locale, "po.link.supplierBalances")}
                    </Link>
                  </li>
                  {supplier ? (
                    <li>
                      <Link
                        href={supplierDetailsHref(supplier.id)}
                        className="font-semibold text-[var(--am-blue-700)] hover:underline"
                      >
                        {supplierLabel}
                      </Link>
                    </li>
                  ) : null}
                </ul>
              </SectionCard>
            </div>
          ) : null}

          {tab === "notes" ? (
            <SectionCard title={to(locale, "po.tab.notes")}>
              {order.notes.trim() ? (
                <p className="whitespace-pre-wrap px-4 py-4 text-[13px] text-[var(--am-text-primary)]">
                  {order.notes}
                </p>
              ) : (
                <p className="px-4 py-8 text-center text-[12.5px] text-[var(--am-text-secondary)]">
                  {to(locale, "po.notesEmpty")}
                </p>
              )}
            </SectionCard>
          ) : null}

          {tab === "attachments" ? (
            <SectionCard title={to(locale, "po.tab.attachments")}>
              <p className="px-4 py-8 text-center text-[12.5px] text-[var(--am-text-secondary)]">
                {to(locale, "po.attachmentsUnavailable")}
              </p>
            </SectionCard>
          ) : null}

          {tab === "activity" ? (
            <SectionCard title={to(locale, "po.tab.activity")}>
              {relatedActivity.length === 0 ? (
                <p className="px-4 py-8 text-center text-[12.5px] text-[var(--am-text-secondary)]">
                  {to(locale, "po.activityEmpty")}
                </p>
              ) : (
                <ul className="divide-y divide-[var(--am-border-default)]">
                  {relatedActivity.map((ev: ClientActivityEvent) => (
                    <li key={ev.id} className="px-4 py-3 text-[12.5px]">
                      <p className="font-semibold text-[var(--am-text-primary)]">
                        {locale === "ar" ? ev.summaryAr : ev.summaryEn}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]">
                        <span dir="ltr">
                          {formatDateTime(ev.createdAt, locale)}
                        </span>
                        {" · "}
                        {locale === "ar" ? ev.actorNameAr : ev.actorNameEn}
                        {" · "}
                        {ev.action}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          ) : null}
        </div>
      </PageSurface>

      <ModalDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={to(locale, "po.editDraft")}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
              onClick={() => setEditOpen(false)}
            >
              {to(locale, "ops.cancel")}
            </button>
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={saveEdit}
            >
              {to(locale, "ops.save")}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {to(locale, "po.notes")}
            </span>
            <textarea
              className={inputClass}
              rows={2}
              value={editForm.notes}
              onChange={(e) =>
                setEditForm({ ...editForm, notes: e.target.value })
              }
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {to(locale, "po.reference")}
            </span>
            <input
              className={inputClass}
              dir="ltr"
              value={editForm.referenceNumber ?? ""}
              onChange={(e) =>
                setEditForm({ ...editForm, referenceNumber: e.target.value })
              }
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {to(locale, "po.warehouse")}
            </span>
            <select
              className={inputClass}
              value={editForm.warehouseId ?? ""}
              onChange={(e) =>
                setEditForm({ ...editForm, warehouseId: e.target.value })
              }
            >
              <option value="">—</option>
              {warehouses
                .filter((w) => w.status === "active")
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {locale === "ar" ? w.nameAr : w.nameEn}
                  </option>
                ))}
            </select>
          </label>
          <div className="space-y-2">
            {editForm.lines.map((line, index) => (
              <div
                key={index}
                className="grid gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-2 sm:grid-cols-[1fr_5rem_6rem]"
              >
                <select
                  className={inputClass}
                  value={line.itemId}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      lines: editForm.lines.map((l, i) =>
                        i === index ? { ...l, itemId: e.target.value } : l,
                      ),
                    })
                  }
                >
                  <option value="">—</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.itemCode} —{" "}
                      {locale === "ar" ? item.nameAr : item.nameEn}
                    </option>
                  ))}
                </select>
                <input
                  className={inputClass}
                  dir="ltr"
                  value={line.quantity}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      lines: editForm.lines.map((l, i) =>
                        i === index ? { ...l, quantity: e.target.value } : l,
                      ),
                    })
                  }
                />
                <input
                  className={inputClass}
                  dir="ltr"
                  value={line.unitPrice}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      lines: editForm.lines.map((l, i) =>
                        i === index ? { ...l, unitPrice: e.target.value } : l,
                      ),
                    })
                  }
                />
              </div>
            ))}
          </div>
        </div>
      </ModalDialog>
    </>
  );
}

function PurchaseOrderDetailsInner({ id }: { id: string }) {
  const { locale } = useLocale();
  const orders = usePurchaseOrders();
  const storeOrder = useMemo(
    () => orders.find((o) => o.id === id || o.number === id),
    [orders, id],
  );

  const dashboardOrder = PURCHASE_ORDERS.find((po) => po.id === id);
  const linked = findSupplierLinkedPo(id);

  if (storeOrder) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <StorePurchaseOrderPanel order={storeOrder} />
      </PageFrame>
    );
  }

  if (!dashboardOrder && !linked) {
    return (
      <PageFrame>
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden lg:block">
            <h1 className="am-text-page-title">{td(locale, "po.details")}</h1>
          </div>
        </div>
        <PageSurface className="items-center justify-center gap-3 p-8 text-center">
          <ShoppingCart
            className="size-8 text-[var(--am-text-secondary)]"
            aria-hidden
          />
          <p className="text-[14px] font-semibold text-[var(--am-text-primary)]">
            {td(locale, "po.notFound")}
          </p>
          <p className="font-mono text-[12px] text-[var(--am-text-secondary)]">
            {id}
          </p>
          <Link
            href="/purchase-orders"
            className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
          >
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
            {td(locale, "po.viewAll")}
          </Link>
        </PageSurface>
      </PageFrame>
    );
  }

  if (linked && !dashboardOrder) {
    const supplier = locale === "ar" ? linked.supplierAr : linked.supplierEn;
    return (
      <PageFrame className="am-page--flow gap-3">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--am-text-secondary)]"
        >
          <Link href="/purchase-orders" className="hover:text-[var(--am-blue-700)]">
            {to(locale, "po.title")}
          </Link>
          <span aria-hidden>/</span>
          <span className="font-mono" dir="ltr">
            {linked.id}
          </span>
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={supplierDetailsHref(linked.supplierId, { tab: "orders" })}
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold text-[var(--am-text-primary)]"
          >
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
            {ts(locale, "suppliers.details.back")}
          </Link>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--am-text-secondary)]">
              {td(locale, "po.details")}
            </p>
            <h1 className="am-text-page-title mt-1 font-mono tracking-tight">
              {linked.id}
            </h1>
            <p className="mt-1 text-[13px] text-[var(--am-text-secondary)]">
              {supplier}
            </p>
            <p className="mt-1 text-[11.5px] text-[var(--am-text-secondary)]">
              {to(locale, "po.notExternal")}
            </p>
          </div>
          <StatusBadge
            label={ts(
              locale,
              `suppliers.po.${linked.status}` as SupplierKey,
            )}
            tone={ledgerStatusTone(linked.status)}
            className="px-2.5"
          />
        </div>
        <PageSurface fill={false} className="overflow-hidden">
          <dl className="divide-y divide-[var(--am-border-default)]">
            {[
              { label: td(locale, "po.id"), value: linked.id, mono: true },
              { label: td(locale, "po.supplier"), value: supplier },
              {
                label: td(locale, "po.amount"),
                value: formatMoney(linked.amount, "USD", locale),
              },
              {
                label: td(locale, "po.date"),
                value: formatIsoDate(linked.date, locale),
              },
            ].map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] sm:items-center sm:gap-4"
              >
                <dt className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
                  {row.label}
                </dt>
                <dd
                  className={
                    row.mono
                      ? "font-mono text-[13px] tabular-nums text-[var(--am-text-primary)]"
                      : "text-[13px] font-medium text-[var(--am-text-primary)]"
                  }
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </PageSurface>
      </PageFrame>
    );
  }

  const order = dashboardOrder!;
  const supplier = locale === "ar" ? order.supplierAr : order.supplierEn;
  const date = locale === "ar" ? order.dateAr : order.dateEn;

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/purchase-orders"
          className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold text-[var(--am-text-primary)]"
        >
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
          {td(locale, "po.viewAll")}
        </Link>
      </div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--am-text-secondary)]">
            {td(locale, "po.details")}
          </p>
          <h1 className="am-text-page-title mt-1 font-mono tracking-tight">
            {order.id}
          </h1>
          <p className="mt-1 text-[13px] text-[var(--am-text-secondary)]">
            {supplier}
          </p>
        </div>
        <StatusBadge
          label={td(locale, LEGACY_STATUS_KEY[order.status])}
          tone={order.status as StatusTone}
          className="px-2.5"
        />
      </div>

      <PageSurface fill={false} className="overflow-hidden">
        <dl className="divide-y divide-[var(--am-border-default)]">
          {[
            { label: td(locale, "po.id"), value: order.id, mono: true },
            { label: td(locale, "po.supplier"), value: supplier },
            {
              label: td(locale, "po.amount"),
              value: formatEgp(order.amount, locale),
            },
            { label: td(locale, "po.date"), value: date },
          ].map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] sm:items-center sm:gap-4"
            >
              <dt className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
                {row.label}
              </dt>
              <dd
                className={
                  row.mono
                    ? "font-mono text-[13px] tabular-nums text-[var(--am-text-primary)]"
                    : "text-[13px] font-medium text-[var(--am-text-primary)]"
                }
              >
                {row.value}
              </dd>
            </div>
          ))}
          <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] sm:items-center sm:gap-4">
            <dt className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
              {td(locale, "po.statusLabel")}
            </dt>
            <dd>
              <StatusBadge
                label={td(locale, LEGACY_STATUS_KEY[order.status])}
                tone={order.status as StatusTone}
              />
            </dd>
          </div>
        </dl>
      </PageSurface>
    </PageFrame>
  );
}

export function PurchaseOrderDetailsView({ id }: { id: string }) {
  return (
    <ToastProvider>
      <PurchaseOrderDetailsInner id={id} />
    </ToastProvider>
  );
}
