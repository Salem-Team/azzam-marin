"use client";

import { useMemo } from "react";
import { Trophy } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { ViewAllLink } from "@/components/dashboard/view-all-link";
import { td } from "@/i18n/dashboard";
import type { DateRangeValue } from "@/lib/date-range";
import { buildBestSellingReport } from "@/lib/inventory-reports";
import { useItems } from "@/lib/items-store";
import { netSoldQuantityByItem } from "@/lib/sales-returns-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

export function BestSellersCard({ period }: { period?: DateRangeValue }) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const items = useItems();

  const rows = useMemo(() => {
    if (!mounted) return [];
    const net = netSoldQuantityByItem(
      period?.start && period?.end
        ? {
            fromIso: period.start.toISOString().slice(0, 10),
            toIso: period.end.toISOString().slice(0, 10),
          }
        : undefined,
    );
    return buildBestSellingReport(items, { netSoldByItem: net }).slice(0, 5);
  }, [mounted, items, period]);

  return (
    <DashboardCard
      title={locale === "ar" ? "الأصناف الأكثر مبيعًا" : "Best-selling items"}
      href="/reports/inventory?tab=best-selling"
      hrefLabel={`${td(locale, "dash.goTo")} ${locale === "ar" ? "التقرير" : "report"}`}
      icon={<Trophy className="size-3.5" aria-hidden />}
      bodyClassName="flex flex-col gap-2 p-3.5"
      action={
        <ViewAllLink
          href="/reports/inventory?tab=best-selling"
          label={td(locale, "po.viewAll")}
        />
      }
    >
      {rows.length === 0 ? (
        <p className="text-[12.5px] text-[var(--am-text-secondary)]">
          {locale === "ar"
            ? "لا مبيعات مرحّلة في الفترة."
            : "No posted sales in period."}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li
              key={row.itemId}
              className="flex items-center justify-between gap-2 text-[12.5px]"
            >
              <span className="min-w-0 truncate font-medium text-[var(--am-text-primary)]">
                {locale === "ar" ? row.nameAr : row.nameEn}
              </span>
              <span className="shrink-0 font-mono tabular-nums" dir="ltr">
                {row.netSoldQty}
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}
