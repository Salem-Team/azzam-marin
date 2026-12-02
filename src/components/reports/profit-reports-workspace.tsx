"use client";

import { useMemo, useState } from "react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { tif } from "@/i18n/import-finance";
import type { DateRangeValue } from "@/lib/date-range";
import { formatMoney } from "@/lib/format";
import { buildProfitReport, profitReportTotals } from "@/lib/profit-reports";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useLocale } from "@/providers/locale-provider";

export function ProfitReportsWorkspace() {
  const { locale } = useLocale();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  useSalesInvoices();
  const rows = useMemo(() => buildProfitReport(period), [period]);
  const totals = profitReportTotals(rows);

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{tif(locale, "rpt.profit.title")}</h1>
          <p className="mt-1 text-[12px] text-[var(--am-text-secondary)]">{tif(locale, "rpt.profit.estimate")}</p>
        </div>
        <DateRangeFilter value={period} onChange={setPeriod} />
      </div>
      <PageSurface fill={false}>
        <table className="w-full text-[12.5px]">
          <tbody>
            {rows.map((r) => (
              <tr key={r.invoiceNumber} className="border-t border-[var(--am-border-default)]">
                <td className="px-3 py-2 font-mono" dir="ltr">{r.invoiceNumber}</td>
                <td className="px-3 py-2" dir="ltr">{formatMoney(r.estimatedProfit, "USD", locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 px-3 text-[13px] font-semibold" dir="ltr">
          {formatMoney(totals.estimatedProfit, "USD", locale)}
        </p>
      </PageSurface>
    </PageFrame>
  );
}