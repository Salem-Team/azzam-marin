"use client";

import { useMemo, useState } from "react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { tif } from "@/i18n/import-finance";
import type { DateRangeValue } from "@/lib/date-range";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { buildProfitReport, profitReportTotals } from "@/lib/profit-reports";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useLocale } from "@/providers/locale-provider";

export function ProfitReportWorkspace() {
  const { locale } = useLocale();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  useSalesInvoices();

  const rows = useMemo(() => buildProfitReport(period), [period]);
  const totals = profitReportTotals(rows);

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">
            {tif(locale, "rpt.profit.title")}
          </h1>
          <p className="mt-1 text-[12px] text-[var(--am-text-secondary)]">
            {locale === "ar"
              ? "تقديري: إيراد مرحّل − تكلفة الكتالوج × الكمية. ليست FIFO/متوسط/وصول."
              : "Estimate: posted revenue − catalog cost × qty. Not FIFO/WAC/landed."}
          </p>
        </div>
        <DateRangeFilter value={period} onChange={setPeriod} />
      </div>
      <div className="am-kpi-grid">
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {locale === "ar" ? "المبيعات" : "Sales total"}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatMoney(totals.revenue, "USD", locale)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {locale === "ar" ? "تكلفة تقديرية (COGS)" : "Estimated COGS"}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatMoney(totals.estimatedCost, "USD", locale)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {locale === "ar" ? "ربح إجمالي مقدّر" : "Estimated gross profit"}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatMoney(totals.estimatedProfit, "USD", locale)}
          </p>
        </PageSurface>
      </div>
      <PageSurface fill={false} className="overflow-x-auto">
        {rows.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {locale === "ar"
              ? `فواتير مرحّلة في النطاق: 0`
              : `Posted invoices in range: 0`}
          </p>
        ) : (
          <table className="w-full min-w-[40rem] text-start text-[12.5px]">
            <thead className="am-table-head">
              <tr>
                <th className="px-3 py-2.5">
                  {locale === "ar" ? "الفاتورة" : "Invoice"}
                </th>
                <th className="px-3 py-2.5">
                  {locale === "ar" ? "التاريخ" : "Date"}
                </th>
                <th className="px-3 py-2.5">
                  {locale === "ar" ? "المبيعات" : "Sales"}
                </th>
                <th className="px-3 py-2.5">
                  {locale === "ar" ? "تكلفة مقدّرة" : "Est. COGS"}
                </th>
                <th className="px-3 py-2.5">
                  {locale === "ar" ? "ربح مقدّر" : "Est. profit"}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.invoiceNumber}
                  className="border-t border-[var(--am-border-default)]"
                >
                  <td className="px-3 py-2 font-mono" dir="ltr">
                    {r.invoiceNumber}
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
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </PageSurface>
    </PageFrame>
  );
}
