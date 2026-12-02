"use client";

import { useMemo, useState } from "react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { tif } from "@/i18n/import-finance";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { convertUsdToEgp } from "@/lib/exchange-rates-store";
import { formatMoney } from "@/lib/format";
import { getItemById } from "@/lib/items-store";
import {
  listSalesInvoices,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import { useLocale } from "@/providers/locale-provider";

export function ProfitReportWorkspace() {
  const { locale } = useLocale();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();

  const summary = useMemo(() => {
    const invoices = listSalesInvoices().filter((inv) => {
      if (inv.status !== "posted") return false;
      if (period && !isoDateInRange(inv.invoiceDate, period)) return false;
      return true;
    });
    let revenueUsd = 0;
    let cogsUsd = 0;
    for (const inv of invoices) {
      const total = salesInvoiceTotal(inv);
      const asUsd =
        inv.currency === "USD"
          ? total
          : total / (convertUsdToEgp(1, inv.invoiceDate) || 1);
      revenueUsd += asUsd;
      for (const line of inv.lines) {
        const item = getItemById(line.itemId);
        cogsUsd += (item?.costUsd ?? 0) * line.quantity;
      }
    }
    return {
      revenueUsd,
      cogsUsd,
      profitUsd: revenueUsd - cogsUsd,
      invoiceCount: invoices.length,
    };
  }, [period]);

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
            {locale === "ar" ? "الإيراد" : "Revenue"}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatMoney(summary.revenueUsd, "USD", locale)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {locale === "ar" ? "تكلفة تقديرية" : "Estimated COGS"}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatMoney(summary.cogsUsd, "USD", locale)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {locale === "ar" ? "الربح التقديري" : "Estimated profit"}
          </p>
          <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
            {formatMoney(summary.profitUsd, "USD", locale)}
          </p>
        </PageSurface>
      </div>
      <PageSurface fill={false} className="p-4 text-[13px]">
        {locale === "ar"
          ? `فواتير مرحّلة في النطاق: ${summary.invoiceCount}`
          : `Posted invoices in range: ${summary.invoiceCount}`}
      </PageSurface>
    </PageFrame>
  );
}
