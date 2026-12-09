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
import { formatMoney } from "@/lib/format";
import { formatPctOrDash } from "@/lib/profitability-math";
import {
  buildProfitabilityDashboard,
  type ProfitabilityGranularity,
} from "@/lib/profitability-dashboard";
import { buildReportDocumentFromMatrix } from "@/lib/report-document-export";
import { useImportShipments } from "@/lib/import-shipments-store";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

type DimView = "items" | "customers" | "suppliers" | "containers";

function ProfitabilityDashboardWorkspaceInner() {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [granularity, setGranularity] =
    useState<ProfitabilityGranularity>("monthly");
  const [dim, setDim] = useState<DimView>("items");
  useSalesInvoices();
  useSalesReturns();
  useImportShipments();

  const dash = useMemo(() => {
    if (!mounted) {
      return {
        period: undefined,
        granularity,
        buckets: [],
        totals: {
          revenue: 0,
          estimatedCost: 0,
          estimatedProfit: 0,
          grossMarginPct: null,
          markupPct: null,
          costBasis: "missing" as const,
          costIncomplete: false,
          rowCount: 0,
          netProfitAvailable: false as const,
        },
        netProfitAvailable: false as const,
        dimensions: {
          items: [],
          customers: [],
          suppliers: [],
          containers: [],
        },
      };
    }
    return buildProfitabilityDashboard(period, granularity);
  }, [period, granularity, mounted]);

  const granButtons: {
    id: ProfitabilityGranularity;
    label: Parameters<typeof tif>[1];
  }[] = [
    { id: "daily", label: "rpt.pfd.daily" },
    { id: "monthly", label: "rpt.pfd.monthly" },
    { id: "annual", label: "rpt.pfd.annual" },
  ];

  const dimButtons: { id: DimView; label: Parameters<typeof tif>[1] }[] = [
    { id: "items", label: "rpt.pfd.dim.items" },
    { id: "customers", label: "rpt.pfd.dim.customers" },
    { id: "suppliers", label: "rpt.pfd.dim.suppliers" },
    { id: "containers", label: "rpt.pfd.dim.containers" },
  ];

  function buildExportModel() {
    const headers =
      locale === "ar"
        ? ["الفترة", "الإيراد", "التكلفة", "الربح", "الهامش", "مستندات"]
        : ["Period", "Revenue", "Cost", "Profit", "Margin", "Docs"];
    const matrix = dash.buckets.map((b) => [
      locale === "ar" ? b.labelAr : b.labelEn,
      b.revenue,
      b.estimatedCost,
      b.estimatedProfit,
      formatPctOrDash(b.grossMarginPct),
      b.documentCount,
    ]);
    return buildReportDocumentFromMatrix({
      locale,
      title: tif(locale, "rpt.pfd.title"),
      subtitle: tif(locale, dimButtons.find((d) => d.id === dim)!.label),
      fileStem: `profitability-${granularity}-${todayIsoDate()}`,
      headers,
      matrix,
    });
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="am-text-page-title">
            {tif(locale, "rpt.pfd.title")}
          </h1>
          <p className="mt-1 max-w-3xl text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "rpt.pfd.estimate")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/reports/profit"
            className="am-btn am-btn--secondary text-[12px]"
          >
            {tif(locale, "rpt.pfd.link.profit")}
          </Link>
          <Link
            href="/containers"
            className="am-btn am-btn--secondary text-[12px]"
          >
            {tif(locale, "rpt.pfd.link.containers")}
          </Link>
          <DateRangeFilter value={period} onChange={setPeriod} />
          <DocumentExportMenu
            disabled={dash.buckets.length === 0}
            getModel={() => buildExportModel()}
          />
        </div>
      </div>

      <div className="am-kpi-grid">
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "rpt.profit.gross")}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatMoney(dash.totals.estimatedProfit, "USD", locale)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "rpt.profit.margin")}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatPctOrDash(dash.totals.grossMarginPct)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "rpt.profit.markup")}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatPctOrDash(dash.totals.markupPct)}
          </p>
        </PageSurface>
      </div>

      <p className="text-[12px] text-[var(--am-text-secondary)]">
        {tif(locale, "rpt.profit.netBlocked")}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] text-[var(--am-text-secondary)]">
          {tif(locale, "rpt.pfd.granularity")}
        </span>
        {granButtons.map((g) => (
          <button
            key={g.id}
            type="button"
            className={cn(
              "am-btn am-btn--secondary",
              granularity === g.id && "am-btn--primary",
            )}
            onClick={() => setGranularity(g.id)}
          >
            {tif(locale, g.label)}
          </button>
        ))}
      </div>

      <PageSurface fill={false} className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-start text-[12.5px]">
          <thead className="am-table-head">
            <tr>
              <th className="px-3 py-2.5">{tif(locale, "rpt.pfd.col.period")}</th>
              <th className="px-3 py-2.5">
                {tif(locale, "rpt.profit.col.sales")}
              </th>
              <th className="px-3 py-2.5">
                {tif(locale, "rpt.profit.col.gross")}
              </th>
              <th className="px-3 py-2.5">
                {tif(locale, "rpt.profit.col.margin")}
              </th>
              <th className="px-3 py-2.5">{tif(locale, "rpt.pfd.col.docs")}</th>
            </tr>
          </thead>
          <tbody>
            {dash.buckets.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-3 py-6 text-center text-[var(--am-text-secondary)]"
                >
                  {tif(locale, "rpt.profit.empty")}
                </td>
              </tr>
            ) : (
              dash.buckets.map((b) => (
                <tr
                  key={b.key}
                  className="border-t border-[var(--am-border-default)]"
                >
                  <td className="px-3 py-2 font-mono" dir="ltr">
                    {locale === "ar" ? b.labelAr : b.labelEn}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                    {formatMoney(b.revenue, "USD", locale)}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                    {formatMoney(b.estimatedProfit, "USD", locale)}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                    {formatPctOrDash(b.grossMarginPct)}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                    {b.documentCount}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </PageSurface>

      <div className="flex flex-wrap gap-2">
        {dimButtons.map((d) => (
          <button
            key={d.id}
            type="button"
            className={cn(
              "am-btn am-btn--secondary",
              dim === d.id && "am-btn--primary",
            )}
            onClick={() => setDim(d.id)}
          >
            {tif(locale, d.label)}
          </button>
        ))}
      </div>

      <PageSurface fill={false} className="overflow-x-auto">
        {dim === "items" ? (
          <table className="w-full min-w-[40rem] text-[12.5px]">
            <tbody>
              {dash.dimensions.items.slice(0, 25).map((r) => (
                <tr
                  key={r.itemId}
                  className="border-t border-[var(--am-border-default)]"
                >
                  <td className="px-3 py-2 font-mono" dir="ltr">
                    {r.itemCode}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                    {formatMoney(r.estimatedProfit, "USD", locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {dim === "customers" ? (
          <table className="w-full min-w-[40rem] text-[12.5px]">
            <tbody>
              {dash.dimensions.customers.slice(0, 25).map((r) => (
                <tr
                  key={r.customerId}
                  className="border-t border-[var(--am-border-default)]"
                >
                  <td className="px-3 py-2 font-mono" dir="ltr">
                    {r.code}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                    {formatMoney(r.estimatedProfit, "USD", locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {dim === "suppliers" ? (
          <table className="w-full min-w-[40rem] text-[12.5px]">
            <tbody>
              {dash.dimensions.suppliers.slice(0, 25).map((r) => (
                <tr
                  key={r.supplierId}
                  className="border-t border-[var(--am-border-default)]"
                >
                  <td className="px-3 py-2 font-mono" dir="ltr">
                    {r.code}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                    {formatMoney(r.estimatedProfit, "USD", locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {dim === "containers" ? (
          <table className="w-full min-w-[48rem] text-[12.5px]">
            <thead className="am-table-head">
              <tr>
                <th className="px-3 py-2.5">
                  {tif(locale, "rpt.csm.col.container")}
                </th>
                <th className="px-3 py-2.5">
                  {tif(locale, "rpt.csm.col.status")}
                </th>
                <th className="px-3 py-2.5">
                  {tif(locale, "rpt.csm.col.profit")}
                </th>
              </tr>
            </thead>
            <tbody>
              {dash.dimensions.containers.slice(0, 25).map((r) => (
                <tr
                  key={r.shipmentId}
                  className="border-t border-[var(--am-border-default)]"
                >
                  <td className="px-3 py-2 font-mono" dir="ltr">
                    {r.shipmentNumber}
                  </td>
                  <td className="px-3 py-2">{r.status}</td>
                  <td className="px-3 py-2 text-[var(--am-text-secondary)]">
                    {tif(locale, "rpt.csm.profit.unavailable")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </PageSurface>
    </PageFrame>
  );
}

export function ProfitabilityDashboardWorkspace() {
  return (
    <ToastProvider>
      <ProfitabilityDashboardWorkspaceInner />
    </ToastProvider>
  );
}