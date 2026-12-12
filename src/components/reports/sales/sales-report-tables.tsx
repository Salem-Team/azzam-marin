"use client";

import type { FinColumn } from "@/components/reports/financial/fin-shared";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { tsrh } from "@/i18n/sales-reports-hub";
import { formatCount, formatIsoDate, formatShare } from "@/lib/format";
import type {
  CustomerSalesRow,
  InvoiceSalesRow,
  ItemSalesRow,
  ReportCurrency,
  ReturnSalesRow,
  SalesFact,
} from "@/lib/sales-reports-hub";
import { salesCustomerName } from "@/lib/sales-invoices-hub";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

import { money, paymentLabel } from "./sales-report-shared";

/* ─────────────────────────── Cells ─────────────────────────── */

export function ShareCell({ value }: { value: number }) {
  const { locale } = useLocale();
  return (
    <span className="inline-flex items-center justify-end gap-1.5">
      <span className="hidden h-1.5 w-12 overflow-hidden rounded-full bg-[var(--am-surface-page)] lg:block" aria-hidden>
        <span className="block h-full rounded-full bg-[var(--am-blue-700)]" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </span>
      <span dir="ltr" className="tabular-nums">
        {formatShare(value, locale)}
      </span>
    </span>
  );
}

export function ProfitCell({ value, currency }: { value: number | null; currency: ReportCurrency }) {
  const { locale } = useLocale();
  if (value == null) {
    return (
      <span className="text-[var(--am-text-muted)]" title={tsrh(locale, "srh.kpi.costIncomplete")}>
        —
      </span>
    );
  }
  return (
    <span dir="ltr" className={value < 0 ? "font-semibold text-[var(--am-danger-600)]" : "font-semibold text-[var(--am-success-600)]"}>
      {money(value, currency, locale)}
    </span>
  );
}

function Amount({ value, currency, strong, negative }: { value: number; currency: ReportCurrency; strong?: boolean; negative?: boolean }) {
  const { locale } = useLocale();
  return (
    <span
      dir="ltr"
      className={
        strong ? "font-bold text-[var(--am-text-primary)]" : negative && value > 0 ? "text-[var(--am-danger-600)]" : undefined
      }
    >
      {money(value, currency, locale)}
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

export function customerLabel(row: { nameEn: string; nameAr: string }, locale: Locale): string {
  return locale === "ar" ? row.nameAr : row.nameEn;
}

/* ─────────────────────────── Column builders ─────────────────────────── */

export function customerColumns(locale: Locale, c: ReportCurrency, canSeeProfit: boolean): FinColumn<CustomerSalesRow>[] {
  return [
    {
      id: "customer",
      header: tsrh(locale, "srh.col.customer"),
      mobile: "title",
      render: (r) => <NameCode name={customerLabel(r, locale)} code={r.code} />,
    },
    { id: "inv", header: tsrh(locale, "srh.col.invoices"), align: "end", render: (r) => formatCount(r.invoices, locale) },
    { id: "gross", header: tsrh(locale, "srh.col.gross"), align: "end", render: (r) => <Amount value={r.gross} currency={c} /> },
    { id: "disc", header: tsrh(locale, "srh.col.discounts"), align: "end", render: (r) => <Amount value={r.discounts} currency={c} /> },
    { id: "ret", header: tsrh(locale, "srh.col.returns"), align: "end", render: (r) => <Amount value={r.returns} currency={c} negative /> },
    { id: "units", header: tsrh(locale, "srh.col.units"), align: "end", render: (r) => formatCount(r.netUnits, locale) },
    { id: "net", header: tsrh(locale, "srh.col.net"), align: "end", mobile: "value", render: (r) => <Amount value={r.netSales} currency={c} strong /> },
    { id: "share", header: tsrh(locale, "srh.col.share"), align: "end", render: (r) => <ShareCell value={r.sharePct} /> },
    ...(canSeeProfit
      ? [{ id: "gp", header: tsrh(locale, "srh.col.profit"), align: "end" as const, render: (r: CustomerSalesRow) => <ProfitCell value={r.grossProfit} currency={c} /> }]
      : []),
    { id: "last", header: tsrh(locale, "srh.col.last"), render: (r) => (r.lastSale ? formatIsoDate(r.lastSale, locale) : "—") },
  ];
}

export function itemColumns(locale: Locale, c: ReportCurrency, canSeeProfit: boolean): FinColumn<ItemSalesRow>[] {
  return [
    {
      id: "item",
      header: tsrh(locale, "srh.col.item"),
      mobile: "title",
      render: (r) => <NameCode name={locale === "ar" ? r.nameAr : r.nameEn} code={r.itemCode} />,
    },
    { id: "sold", header: tsrh(locale, "srh.col.qtySold"), align: "end", render: (r) => formatCount(r.unitsSold, locale) },
    { id: "ret", header: tsrh(locale, "srh.col.qtyReturned"), align: "end", render: (r) => formatCount(r.unitsReturned, locale) },
    { id: "units", header: tsrh(locale, "srh.col.units"), align: "end", render: (r) => <span className="font-semibold">{formatCount(r.netUnits, locale)}</span> },
    { id: "avg", header: tsrh(locale, "srh.col.avgPrice"), align: "end", render: (r) => <Amount value={r.avgPrice} currency={c} /> },
    { id: "net", header: tsrh(locale, "srh.col.net"), align: "end", mobile: "value", render: (r) => <Amount value={r.netSales} currency={c} strong /> },
    { id: "share", header: tsrh(locale, "srh.col.share"), align: "end", render: (r) => <ShareCell value={r.sharePct} /> },
    ...(canSeeProfit
      ? [
          { id: "gp", header: tsrh(locale, "srh.col.profit"), align: "end" as const, render: (r: ItemSalesRow) => <ProfitCell value={r.grossProfit} currency={c} /> },
          {
            id: "margin",
            header: tsrh(locale, "srh.col.margin"),
            align: "end" as const,
            render: (r: ItemSalesRow) => (r.grossMarginPct == null ? "—" : <span dir="ltr">{formatShare(r.grossMarginPct, locale)}</span>),
          },
        ]
      : []),
  ];
}

export function invoiceColumns(
  locale: Locale,
  c: ReportCurrency,
  opts: { showCustomer: boolean; warehouseName: (id: string) => string },
): FinColumn<InvoiceSalesRow>[] {
  return [
    {
      id: "number",
      header: tsrh(locale, "srh.col.invoice"),
      mobile: "title",
      render: (r) => (
        <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
          {r.number}
        </span>
      ),
    },
    { id: "date", header: tsrh(locale, "srh.col.date"), mobile: "subtitle", render: (r) => formatIsoDate(r.date, locale) },
    ...(opts.showCustomer
      ? [{ id: "customer", header: tsrh(locale, "srh.col.customer"), render: (r: InvoiceSalesRow) => <span className="truncate">{salesCustomerName(r.customerId, locale)}</span> }]
      : []),
    { id: "wh", header: tsrh(locale, "srh.col.warehouse"), render: (r) => opts.warehouseName(r.warehouseId) },
    {
      id: "pay",
      header: tsrh(locale, "srh.col.payment"),
      render: (r) => <StatusBadge label={paymentLabel(locale, r.paymentMethod)} tone={r.paymentMethod === "credit" ? "pending" : "finance"} />,
    },
    { id: "units", header: tsrh(locale, "srh.col.qty"), align: "end", render: (r) => formatCount(r.units, locale) },
    { id: "gross", header: tsrh(locale, "srh.col.gross"), align: "end", render: (r) => <Amount value={r.gross} currency={c} /> },
    { id: "disc", header: tsrh(locale, "srh.col.discounts"), align: "end", render: (r) => <Amount value={r.discounts} currency={c} /> },
    {
      id: "net",
      header: tsrh(locale, "srh.col.net"),
      align: "end",
      mobile: "value",
      render: (r) => (
        <span className="inline-flex items-center gap-1.5">
          {r.docCurrency !== c ? (
            <span className="rounded bg-[var(--am-surface-page)] px-1 text-[10px] font-bold text-[var(--am-text-muted)]">{r.docCurrency}</span>
          ) : null}
          <Amount value={r.netSales} currency={c} strong />
        </span>
      ),
    },
  ];
}

export function returnColumns(locale: Locale, c: ReportCurrency, opts: { showCustomer: boolean }): FinColumn<ReturnSalesRow>[] {
  return [
    {
      id: "number",
      header: tsrh(locale, "srh.col.return"),
      mobile: "title",
      render: (r) => (
        <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
          {r.number}
        </span>
      ),
    },
    { id: "date", header: tsrh(locale, "srh.col.date"), mobile: "subtitle", render: (r) => formatIsoDate(r.date, locale) },
    {
      id: "invoice",
      header: tsrh(locale, "srh.col.invoice"),
      render: (r) => (
        <span className="font-mono" dir="ltr">
          {r.invoiceNumber}
        </span>
      ),
    },
    ...(opts.showCustomer
      ? [{ id: "customer", header: tsrh(locale, "srh.col.customer"), render: (r: ReturnSalesRow) => salesCustomerName(r.customerId, locale) }]
      : []),
    { id: "units", header: tsrh(locale, "srh.col.qty"), align: "end", render: (r) => formatCount(r.units, locale) },
    { id: "sellable", header: tsrh(locale, "srh.col.sellable"), align: "end", render: (r) => formatCount(r.sellableUnits, locale) },
    {
      id: "credit",
      header: tsrh(locale, "srh.col.credit"),
      align: "end",
      mobile: "value",
      render: (r) => (
        <span dir="ltr" className="font-bold text-[var(--am-danger-600)]">
          −{money(r.credit, c, locale)}
        </span>
      ),
    },
  ];
}

/** Item drill-down: one row per invoice line / return line. */
export function factColumns(locale: Locale, c: ReportCurrency): FinColumn<SalesFact>[] {
  return [
    {
      id: "doc",
      header: tsrh(locale, "srh.col.invoice"),
      mobile: "title",
      render: (r) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
            {r.kind === "return" ? r.returnNumber : r.invoiceNumber}
          </span>
          {r.kind === "return" ? (
            <span className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
              {r.invoiceNumber}
            </span>
          ) : null}
        </span>
      ),
    },
    { id: "date", header: tsrh(locale, "srh.col.date"), mobile: "subtitle", render: (r) => formatIsoDate(r.date, locale) },
    { id: "customer", header: tsrh(locale, "srh.col.customer"), render: (r) => salesCustomerName(r.customerId, locale) },
    { id: "qty", header: tsrh(locale, "srh.col.qty"), align: "end", render: (r) => formatCount(r.kind === "return" ? -r.quantity : r.quantity, locale) },
    {
      id: "price",
      header: tsrh(locale, "srh.col.avgPrice"),
      align: "end",
      render: (r) => (r.quantity > 0 ? <Amount value={Math.abs(r.net) / r.quantity} currency={c} /> : "—"),
    },
    { id: "disc", header: tsrh(locale, "srh.col.discounts"), align: "end", render: (r) => (r.kind === "sale" ? <Amount value={r.discount} currency={c} /> : "—") },
    {
      id: "net",
      header: tsrh(locale, "srh.col.net"),
      align: "end",
      mobile: "value",
      render: (r) => (
        <span dir="ltr" className={r.net < 0 ? "font-bold text-[var(--am-danger-600)]" : "font-bold text-[var(--am-text-primary)]"}>
          {r.net < 0 ? "−" : ""}
          {money(Math.abs(r.net), c, locale)}
        </span>
      ),
    },
  ];
}
