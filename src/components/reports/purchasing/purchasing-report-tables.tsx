"use client";

import { StatusBadge } from "@/components/dashboard/status-badge";
import type { FinColumn } from "@/components/reports/financial/fin-shared";
import { ShareCell } from "@/components/reports/sales/sales-report-tables";
import { periodLabel, periodSpan } from "@/components/reports/sales/sales-report-shared";
import { tprh } from "@/i18n/purchasing-reports-hub";
import { purchaseDocumentRef } from "@/lib/purchase-document-ref";
import { formatCount, formatIsoDate } from "@/lib/format";
import { getPurchaseInvoiceById } from "@/lib/purchase-invoices-store";
import type {
  InvoicePurchaseRow,
  ItemPurchaseRow,
  PoFulfilmentRow,
  PurchaseSeriesPoint,
  ReportCurrency,
  ShipmentReportRow,
  SupplierPayable,
  SupplierPaymentRow,
  SupplierPurchaseRow,
} from "@/lib/purchasing-reports-hub";
import { getSupplierById } from "@/lib/suppliers-store";
import type { Locale } from "@/types/i18n";

import { CostStatusBadge, PoStatusBadge, ShipmentStatusBadge, maskedMoney, nameOf, paymentLabel, type PurchasingMasks } from "./purchasing-report-shared";

/* ─────────────────────────── Cells ─────────────────────────── */

function Amount({ value, currency, locale, visible, strong, tone }: { value: number | null; currency: ReportCurrency; locale: Locale; visible: boolean; strong?: boolean; tone?: "danger" }) {
  return (
    <span
      dir="ltr"
      className={
        !visible || value == null
          ? "text-[var(--am-text-muted)]"
          : strong
            ? "font-bold text-[var(--am-text-primary)]"
            : tone === "danger" && value > 0
              ? "font-semibold text-[var(--am-danger-600)]"
              : undefined
      }
    >
      {maskedMoney(value, currency, locale, visible)}
    </span>
  );
}

function NameCode({ name, code }: { name: string; code: string }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate font-bold text-[var(--am-text-primary)]">{name}</span>
      <span className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
        {code}
      </span>
    </span>
  );
}

function DocNumber({ value }: { value: string }) {
  return (
    <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
      {value}
    </span>
  );
}

function Pct({ value, locale }: { value: number; locale: Locale }) {
  return (
    <span className="inline-flex items-center justify-end gap-1.5">
      <span className="hidden h-1.5 w-12 overflow-hidden rounded-full bg-[var(--am-surface-page)] lg:block" aria-hidden>
        <span className="block h-full rounded-full bg-[var(--am-success-600)]" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </span>
      <span dir="ltr" className="tabular-nums">
        {formatCount(Math.round(value), locale)}%
      </span>
    </span>
  );
}

export function supplierLabel(id: string, locale: Locale): string {
  const s = getSupplierById(id);
  return s ? (locale === "ar" ? s.nameAr || s.nameEn : s.nameEn || s.nameAr) : id;
}

/* ─────────────────────────── Column sets ─────────────────────────── */

export function periodColumns(locale: Locale, c: ReportCurrency, m: PurchasingMasks): FinColumn<PurchaseSeriesPoint>[] {
  return [
    {
      id: "period",
      header: tprh(locale, "prh.col.period"),
      mobile: "title",
      render: (r) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-bold text-[var(--am-text-primary)]">{periodLabel(r.key, locale)}</span>
          {periodSpan(r.key, locale) ? <span className="text-[11px] text-[var(--am-text-muted)]">{periodSpan(r.key, locale)}</span> : null}
        </span>
      ),
    },
    { id: "inv", header: tprh(locale, "prh.col.invoices"), align: "end", render: (r) => formatCount(r.invoiceCount, locale) },
    { id: "units", header: tprh(locale, "prh.col.units"), align: "end", render: (r) => formatCount(r.units, locale) },
    { id: "credit", header: tprh(locale, "prh.col.credit"), align: "end", render: (r) => <Amount value={r.creditPurchases} currency={c} locale={locale} visible={m.values} /> },
    { id: "amount", header: tprh(locale, "prh.col.purchases"), align: "end", mobile: "value", render: (r) => <Amount value={r.purchases} currency={c} locale={locale} visible={m.values} strong /> },
  ];
}

export function supplierColumns(
  locale: Locale,
  c: ReportCurrency,
  m: PurchasingMasks,
  payables?: Map<string, SupplierPayable>,
): FinColumn<SupplierPurchaseRow>[] {
  return [
    { id: "supplier", header: tprh(locale, "prh.col.supplier"), mobile: "title", render: (r) => <NameCode name={nameOf(r, locale)} code={r.code} /> },
    { id: "inv", header: tprh(locale, "prh.col.invoices"), align: "end", render: (r) => formatCount(r.invoices, locale) },
    { id: "items", header: tprh(locale, "prh.col.items"), align: "end", render: (r) => formatCount(r.items, locale) },
    { id: "units", header: tprh(locale, "prh.col.units"), align: "end", render: (r) => formatCount(r.units, locale) },
    { id: "last", header: tprh(locale, "prh.col.last"), mobile: "subtitle", render: (r) => (r.lastPurchase ? formatIsoDate(r.lastPurchase, locale) : "—") },
    { id: "credit", header: tprh(locale, "prh.col.credit"), align: "end", render: (r) => <Amount value={r.creditPurchases} currency={c} locale={locale} visible={m.values} /> },
    { id: "amount", header: tprh(locale, "prh.col.purchases"), align: "end", mobile: "value", render: (r) => <Amount value={r.purchases} currency={c} locale={locale} visible={m.values} strong /> },
    { id: "share", header: tprh(locale, "prh.col.share"), align: "end", render: (r) => (m.values ? <ShareCell value={r.sharePct} /> : "—") },
    ...(payables
      ? [
          {
            id: "out",
            header: tprh(locale, "prh.col.outstanding"),
            align: "end" as const,
            render: (r: SupplierPurchaseRow) => <Amount value={payables.get(r.supplierId)?.outstanding ?? 0} currency={c} locale={locale} visible={m.values} tone="danger" />,
          },
        ]
      : []),
  ];
}

export function itemColumns(locale: Locale, c: ReportCurrency, m: PurchasingMasks): FinColumn<ItemPurchaseRow>[] {
  return [
    { id: "item", header: tprh(locale, "prh.col.item"), mobile: "title", render: (r) => <NameCode name={nameOf(r, locale)} code={r.itemCode} /> },
    { id: "units", header: tprh(locale, "prh.col.qty"), align: "end", render: (r) => formatCount(r.units, locale) },
    { id: "sup", header: tprh(locale, "prh.col.suppliers"), align: "end", render: (r) => formatCount(r.suppliers, locale) },
    { id: "avg", header: tprh(locale, "prh.col.avgCost"), align: "end", render: (r) => <Amount value={r.avgUnitCost} currency={c} locale={locale} visible={m.values} /> },
    {
      id: "range",
      header: tprh(locale, "prh.col.minMax"),
      align: "end",
      render: (r) => (
        <span dir="ltr" className="text-[var(--am-text-secondary)]">
          {m.values ? `${maskedMoney(r.minUnitCost, c, locale, true)} – ${maskedMoney(r.maxUnitCost, c, locale, true)}` : tprh(locale, "prh.masked")}
        </span>
      ),
    },
    { id: "lastc", header: tprh(locale, "prh.col.lastCost"), align: "end", render: (r) => <Amount value={r.lastUnitCost} currency={c} locale={locale} visible={m.values} /> },
    { id: "amount", header: tprh(locale, "prh.col.purchases"), align: "end", mobile: "value", render: (r) => <Amount value={r.purchases} currency={c} locale={locale} visible={m.values} strong /> },
    { id: "share", header: tprh(locale, "prh.col.share"), align: "end", render: (r) => (m.values ? <ShareCell value={r.sharePct} /> : "—") },
  ];
}

export function invoiceColumns(
  locale: Locale,
  c: ReportCurrency,
  m: PurchasingMasks,
  opts: { showSupplier: boolean; warehouseName: (id: string) => string; unitPrice?: boolean },
): FinColumn<InvoicePurchaseRow>[] {
  return [
    { id: "number", header: tprh(locale, "prh.col.invoice"), mobile: "title", render: (r) => <DocNumber value={r.number} /> },
    { id: "date", header: tprh(locale, "prh.col.date"), mobile: "subtitle", render: (r) => formatIsoDate(r.date, locale) },
    ...(opts.showSupplier ? [{ id: "supplier", header: tprh(locale, "prh.col.supplier"), render: (r: InvoicePurchaseRow) => supplierLabel(r.supplierId, locale) }] : []),
    {
      id: "ref",
      header: tprh(locale, "prh.col.supplierRef"),
      render: (r) => (
        <span className="font-mono text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr">
          {r.supplierInvoiceNumber || "—"}
        </span>
      ),
    },
    { id: "wh", header: tprh(locale, "prh.col.warehouse"), render: (r) => (r.warehouseId ? opts.warehouseName(r.warehouseId) : "—") },
    { id: "pay", header: tprh(locale, "prh.col.payment"), render: (r) => paymentLabel(locale, r.paymentMethod) },
    { id: "units", header: tprh(locale, "prh.col.qty"), align: "end", render: (r) => formatCount(r.units, locale) },
    ...(opts.unitPrice
      ? [
          {
            id: "unit",
            header: tprh(locale, "prh.col.unitPrice"),
            align: "end" as const,
            render: (r: InvoicePurchaseRow) => <Amount value={r.units > 0 ? Math.round((r.amount / r.units) * 100) / 100 : 0} currency={c} locale={locale} visible={m.values} />,
          },
        ]
      : []),
    { id: "amount", header: tprh(locale, "prh.col.amount"), align: "end", mobile: "value", render: (r) => <Amount value={r.amount} currency={c} locale={locale} visible={m.values} strong /> },
    { id: "out", header: tprh(locale, "prh.col.outstanding"), align: "end", render: (r) => <Amount value={r.outstanding} currency={c} locale={locale} visible={m.values} tone="danger" /> },
  ];
}

export function paymentColumns(locale: Locale, c: ReportCurrency, m: PurchasingMasks, showSupplier: boolean): FinColumn<SupplierPaymentRow>[] {
  return [
    { id: "number", header: tprh(locale, "prh.col.voucher"), mobile: "title", render: (r) => <DocNumber value={r.number} /> },
    { id: "date", header: tprh(locale, "prh.col.date"), mobile: "subtitle", render: (r) => formatIsoDate(r.date, locale) },
    ...(showSupplier ? [{ id: "supplier", header: tprh(locale, "prh.col.supplier"), render: (r: SupplierPaymentRow) => supplierLabel(r.supplierId, locale) }] : []),
    {
      id: "inv",
      header: tprh(locale, "prh.col.invoice"),
      render: (r) => (
        <span className="font-mono text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr">
          {r.purchaseInvoiceId ? (getPurchaseInvoiceById(r.purchaseInvoiceId)?.number ?? r.purchaseInvoiceId) : "—"}
        </span>
      ),
    },
    { id: "amount", header: tprh(locale, "prh.col.amount"), align: "end", mobile: "value", render: (r) => <Amount value={r.amount} currency={c} locale={locale} visible={m.values} strong /> },
  ];
}

export function poColumns(locale: Locale, c: ReportCurrency, m: PurchasingMasks, showSupplier: boolean): FinColumn<PoFulfilmentRow>[] {
  return [
    {
      id: "number",
      header: tprh(locale, "prh.col.po"),
      mobile: "title",
      render: (r) => (
        <span className="flex min-w-0 flex-col">
          <DocNumber value={purchaseDocumentRef(r.poId, r.number)?.number ?? r.number} />
          <span className="text-[10.5px] text-[var(--am-text-muted)]">{tprh(locale, r.origin === "direct_invoice" ? "prh.po.direct" : "prh.po.manual")}</span>
        </span>
      ),
    },
    { id: "date", header: tprh(locale, "prh.col.date"), mobile: "subtitle", render: (r) => formatIsoDate(r.orderDate, locale) },
    ...(showSupplier ? [{ id: "supplier", header: tprh(locale, "prh.col.supplier"), render: (r: PoFulfilmentRow) => supplierLabel(r.supplierId, locale) }] : []),
    {
      id: "status",
      header: tprh(locale, "prh.col.status"),
      render: (r) => (
        <span className="inline-flex flex-wrap items-center gap-1">
          <PoStatusBadge status={r.status} />
          {r.late ? <StatusBadge label={tprh(locale, "prh.po.late")} tone="out" /> : null}
        </span>
      ),
    },
    { id: "ordered", header: tprh(locale, "prh.col.ordered"), align: "end", render: (r) => formatCount(r.orderedQty, locale) },
    { id: "received", header: tprh(locale, "prh.col.received"), align: "end", render: (r) => <Pct value={r.receivedPct} locale={locale} /> },
    { id: "invoiced", header: tprh(locale, "prh.col.invoiced"), align: "end", render: (r) => <Pct value={r.invoicedPct} locale={locale} /> },
    { id: "value", header: tprh(locale, "prh.col.value"), align: "end", mobile: "value", render: (r) => <Amount value={r.orderedValue} currency={c} locale={locale} visible={m.values} strong /> },
  ];
}

export function shipmentColumns(locale: Locale, c: ReportCurrency, m: PurchasingMasks, showSupplier: boolean): FinColumn<ShipmentReportRow>[] {
  return [
    {
      id: "number",
      header: tprh(locale, "prh.col.shipment"),
      mobile: "title",
      render: (r) => (
        <span className="flex min-w-0 flex-col">
          <DocNumber value={r.number} />
          {r.containerNumber ? (
            <span className="font-mono text-[10.5px] text-[var(--am-text-muted)]" dir="ltr">
              {r.containerNumber}
            </span>
          ) : null}
        </span>
      ),
    },
    ...(showSupplier ? [{ id: "supplier", header: tprh(locale, "prh.col.supplier"), render: (r: ShipmentReportRow) => supplierLabel(r.supplierId, locale) }] : []),
    {
      id: "status",
      header: tprh(locale, "prh.col.status"),
      render: (r) => (
        <span className="inline-flex flex-wrap items-center gap-1">
          <ShipmentStatusBadge status={r.status} />
          {r.delayedDays > 0 ? <StatusBadge label={tprh(locale, "prh.ship.delayedBy", { n: formatCount(r.delayedDays, locale) })} tone="out" /> : null}
        </span>
      ),
    },
    { id: "eta", header: tprh(locale, "prh.col.expected"), mobile: "subtitle", render: (r) => formatIsoDate(r.actualArrivalDate || r.expectedArrivalDate || r.refDate, locale) },
    {
      id: "qty",
      header: tprh(locale, "prh.col.received"),
      align: "end",
      render: (r) => (
        <span dir="ltr" className="tabular-nums">
          {formatCount(r.receivedQty, locale)} / {formatCount(r.expectedQty, locale)}
        </span>
      ),
    },
    { id: "goods", header: tprh(locale, "prh.col.goods"), align: "end", render: (r) => <Amount value={r.goodsValue} currency={c} locale={locale} visible={m.values} /> },
    { id: "charges", header: tprh(locale, "prh.col.charges"), align: "end", render: (r) => <Amount value={r.costStatus ? r.charges : null} currency={c} locale={locale} visible={m.landed} /> },
    { id: "cost", header: tprh(locale, "prh.col.cost"), render: (r) => <CostStatusBadge status={r.costStatus} /> },
    {
      id: "landed",
      header: tprh(locale, "prh.col.landed"),
      align: "end",
      mobile: "value",
      render: (r) => <Amount value={r.landedTotal} currency={c} locale={locale} visible={m.landed && m.values} strong />,
    },
  ];
}
