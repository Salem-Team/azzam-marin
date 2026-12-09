"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ToastProvider } from "@/components/ui/toast";
import { tif } from "@/i18n/import-finance";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import type { DateRangeValue } from "@/lib/date-range";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { formatPctOrDash } from "@/lib/profitability-math";
import {
  buildProfitByCustomer,
  buildProfitByItem,
  buildProfitBySupplier,
  buildProfitReport,
  profitReportTotals,
} from "@/lib/profit-reports";
import { buildReportDocumentFromMatrix } from "@/lib/report-document-export";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

type ProfitView = "documents" | "items" | "customers" | "suppliers";

function ProfitReportWorkspaceInner() {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [view, setView] = useState<ProfitView>("documents");
  useSalesInvoices();
  useSalesReturns();

  const rows = useMemo(
    () => (mounted ? buildProfitReport(period) : []),
    [period, mounted],
  );
  const itemRows = useMemo(
    () => (mounted ? buildProfitByItem(period) : []),
    [period, mounted],
  );
  const customerRows = useMemo(
    () => (mounted ? buildProfitByCustomer(period) : []),
    [period, mounted],
  );
  const supplierRows = useMemo(
    () => (mounted ? buildProfitBySupplier(period) : []),
    [period, mounted],
  );
  const totals = profitReportTotals(rows);

  const views: { id: ProfitView; label: string }[] = [
    { id: "documents", label: tif(locale, "rpt.profit.view.documents") },
    { id: "items", label: tif(locale, "rpt.profit.view.items") },
    { id: "customers", label: tif(locale, "rpt.profit.view.customers") },
    { id: "suppliers", label: tif(locale, "rpt.profit.view.suppliers") },
  ];

  function buildExportModel() {
    if (view === "documents") {
      const headers =
        locale === "ar"
          ? ["المستند", "التاريخ", "النوع", "الإيراد", "التكلفة", "الربح", "الهامش"]
          : [
              "Document",
              "Date",
              "Kind",
              "Revenue",
              "Cost",
              "Profit",
              "Margin",
            ];
      const matrix = rows.map((r) => [
        r.invoiceNumber,
        formatIsoDate(r.invoiceDate, locale),
        r.kind,
        r.revenue,
        r.estimatedCost,
        r.estimatedProfit,
        formatPctOrDash(r.grossMarginPct),
      ]);
      return buildReportDocumentFromMatrix({
        locale,
        title: tif(locale, "rpt.profit.title"),
        fileStem: `profit-documents-${todayIsoDate()}`,
        headers,
        matrix,
      });
    }
    if (view === "items") {
      const headers =
        locale === "ar"
          ? ["الصنف", "مباع", "مرتجع", "الإيراد", "التكلفة", "الربح"]
          : ["Item", "Sold", "Returned", "Revenue", "Cost", "Profit"];
      const matrix = itemRows.map((r) => [
        `${locale === "ar" ? r.nameAr : r.nameEn} (${r.itemCode})`,
        r.qtySold,
        r.qtyReturned,
        r.revenue,
        r.estimatedCost,
        r.estimatedProfit,
      ]);
      return buildReportDocumentFromMatrix({
        locale,
        title: tif(locale, "rpt.profit.title"),
        fileStem: `profit-items-${todayIsoDate()}`,
        headers,
        matrix,
      });
    }
    if (view === "customers") {
      const headers =
        locale === "ar"
          ? ["العميل", "الإيراد", "التكلفة", "الربح"]
          : ["Customer", "Revenue", "Cost", "Profit"];
      const matrix = customerRows.map((r) => [
        locale === "ar" ? r.nameAr : r.nameEn,
        r.revenue,
        r.estimatedCost,
        r.estimatedProfit,
      ]);
      return buildReportDocumentFromMatrix({
        locale,
        title: tif(locale, "rpt.profit.title"),
        fileStem: `profit-customers-${todayIsoDate()}`,
        headers,
        matrix,
      });
    }
    const headers =
      locale === "ar"
        ? ["المورد", "الإيراد", "التكلفة", "الربح"]
        : ["Supplier", "Revenue", "Cost", "Profit"];
    const matrix = supplierRows.map((r) => [
      locale === "ar" ? r.nameAr : r.nameEn,
      r.revenue,
      r.estimatedCost,
      r.estimatedProfit,
    ]);
    return buildReportDocumentFromMatrix({
      locale,
      title: tif(locale, "rpt.profit.title"),
      fileStem: `profit-suppliers-${todayIsoDate()}`,
      headers,
      matrix,
    });
  }

  const exportDisabled =
    (view === "documents" && rows.length === 0) ||
    (view === "items" && itemRows.length === 0) ||
    (view === "customers" && customerRows.length === 0) ||
    (view === "suppliers" && supplierRows.length === 0);

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="am-text-page-title">
            {tif(locale, "rpt.profit.title")}
          </h1>
          <p className="mt-1 max-w-3xl text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "rpt.profit.estimate")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/reports/profitability-dashboard"
            className="am-btn am-btn--secondary text-[12px]"
          >
            {tif(locale, "rpt.pfd.title")}
          </Link>
          <DateRangeFilter value={period} onChange={setPeriod} />
          <DocumentExportMenu
            disabled={exportDisabled}
            getModel={() => buildExportModel()}
          />
        </div>
      </div>

      <div className="am-kpi-grid">
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "rpt.profit.sales")}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatMoney(totals.revenue, "USD", locale)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "rpt.profit.cogs")}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatMoney(totals.estimatedCost, "USD", locale)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "rpt.profit.gross")}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatMoney(totals.estimatedProfit, "USD", locale)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "rpt.profit.margin")}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatPctOrDash(totals.grossMarginPct)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "rpt.profit.markup")}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatPctOrDash(totals.markupPct)}
          </p>
        </PageSurface>
      </div>

      <p className="text-[12px] text-[var(--am-text-secondary)]">
        {tif(locale, "rpt.profit.netBlocked")}
        {totals.costIncomplete
          ? ` · ${tif(locale, "rpt.profit.incomplete")}`
          : null}
        {` · ${tif(locale, "rpt.profit.noSupplierExact")}`}
      </p>

      <div className="flex flex-wrap gap-2">
        {views.map((v) => (
          <button
            key={v.id}
            type="button"
            className={cn(
              "am-btn am-btn--secondary",
              view === v.id && "am-btn--primary",
            )}
            onClick={() => setView(v.id)}
          >
            {v.label}
          </button>
        ))}
      </div>

      <PageSurface fill={false} className="overflow-x-auto">
        {view === "documents" ? (
          rows.length === 0 ? (
            <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
              {tif(locale, "rpt.profit.empty")}
            </p>
          ) : (
            <table className="w-full min-w-[48rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.doc")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.date")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.sales")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.cogs")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.gross")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.margin")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.markup")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={`${r.kind}-${r.invoiceNumber}`}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-3 py-2 font-mono" dir="ltr">
                      {r.invoiceNumber}
                      <span className="ms-2 font-sans text-[11px] text-[var(--am-text-secondary)]">
                        {tif(
                          locale,
                          r.kind === "return"
                            ? "rpt.profit.kind.return"
                            : "rpt.profit.kind.invoice",
                        )}
                      </span>
                    </td>
                    <td className="px-3 py-2" dir="ltr">
                      {formatIsoDate(r.invoiceDate, locale)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatMoney(r.revenue, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatMoney(r.estimatedCost, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatMoney(r.estimatedProfit, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatPctOrDash(r.grossMarginPct)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatPctOrDash(r.markupPct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : null}

        {view === "items" ? (
          itemRows.length === 0 ? (
            <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
              {tif(locale, "rpt.profit.empty")}
            </p>
          ) : (
            <table className="w-full min-w-[48rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.item")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.qty")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.sales")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.cogs")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.gross")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.margin")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.markup")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {itemRows.map((r) => (
                  <tr
                    key={r.itemId}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-3 py-2">
                      <span className="font-mono" dir="ltr">
                        {r.itemCode}
                      </span>
                      <span className="ms-2 text-[var(--am-text-secondary)]">
                        {locale === "ar" ? r.nameAr : r.nameEn}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {r.qtySold}
                      {r.qtyReturned > 0 ? ` (−${r.qtyReturned})` : ""}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatMoney(r.revenue, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatMoney(r.estimatedCost, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatMoney(r.estimatedProfit, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatPctOrDash(r.grossMarginPct)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatPctOrDash(r.markupPct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : null}

        {view === "customers" ? (
          customerRows.length === 0 ? (
            <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
              {tif(locale, "rpt.profit.empty")}
            </p>
          ) : (
            <table className="w-full min-w-[52rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.customer")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.sales")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.cogs")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.gross")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.margin")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.markup")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.ar")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {customerRows.map((r) => (
                  <tr
                    key={r.customerId}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-3 py-2">
                      <span className="font-mono" dir="ltr">
                        {r.code}
                      </span>
                      <span className="ms-2">
                        {locale === "ar" ? r.nameAr : r.nameEn}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatMoney(r.revenue, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatMoney(r.estimatedCost, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatMoney(r.estimatedProfit, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatPctOrDash(r.grossMarginPct)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatPctOrDash(r.markupPct)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-[11px]" dir="ltr">
                      {formatMoney(r.outstandingUsd, "USD", locale)}
                      {r.outstandingEgp > 0
                        ? ` · ${formatMoney(r.outstandingEgp, "EGP", locale)}`
                        : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : null}

        {view === "suppliers" ? (
          supplierRows.length === 0 ? (
            <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
              {tif(locale, "rpt.profit.empty")}
            </p>
          ) : (
            <table className="w-full min-w-[52rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.supplier")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.sales")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.cogs")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.gross")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.margin")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.attribution")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tif(locale, "rpt.profit.col.mixed")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {supplierRows.map((r) => (
                  <tr
                    key={r.supplierId}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-3 py-2">
                      <span className="font-mono" dir="ltr">
                        {r.code}
                      </span>
                      <span className="ms-2">
                        {locale === "ar" ? r.nameAr : r.nameEn}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatMoney(r.revenue, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatMoney(r.estimatedCost, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatMoney(r.estimatedProfit, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                      {formatPctOrDash(r.grossMarginPct)}
                    </td>
                    <td className="px-3 py-2 text-[11px] text-[var(--am-text-secondary)]">
                      {tif(
                        locale,
                        r.attributionMethod === "purchase_shipment_link"
                          ? "rpt.profit.attr.shipment"
                          : "rpt.profit.attr.primary",
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {r.mixedStock
                        ? locale === "ar"
                          ? "نعم"
                          : "Yes"
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : null}
      </PageSurface>
    </PageFrame>
  );
}

export function ProfitReportWorkspace() {
  return (
    <ToastProvider>
      <ProfitReportWorkspaceInner />
    </ToastProvider>
  );
}
