"use client";

import { PieChart as PieIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { ChartMenuSelect } from "@/components/dashboard/chart-menu-select";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { td } from "@/i18n/dashboard";
import { buildSalesDistributionByCategory } from "@/lib/dashboard-sales-distribution";
import type { DateRangeValue } from "@/lib/date-range";
import { formatCount, formatEgp, formatEgpCompact } from "@/lib/format";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { ItemCategoryId } from "@/types/catalog";

type CategoryMetric = "value" | "quantity";

const CATEGORY_COLORS = [
  AM_CHART_PALETTE.primary,
  AM_CHART_PALETTE.secondary,
  AM_CHART_PALETTE.positive,
  AM_CHART_PALETTE.warning,
  AM_CHART_PALETTE.muted,
  AM_CHART_PALETTE.benchmark,
] as const;

function categoryLabel(id: ItemCategoryId, locale: "en" | "ar"): string {
  const labels: Record<ItemCategoryId, { en: string; ar: string }> = {
    oils_supplies: { en: "Oils & supplies", ar: "زيوت ومستلزمات" },
    electrical: { en: "Electrical", ar: "كهرباء" },
    rigging: { en: "Rigging", ar: "تجهيز" },
    cooling_fluids: { en: "Cooling fluids", ar: "سوائل تبريد" },
    coatings: { en: "Coatings", ar: "طلاءات" },
    hardware: { en: "Hardware", ar: "عدد" },
    hoses: { en: "Hoses", ar: "خراطيم" },
    sealing: { en: "Sealing", ar: "إحكام" },
    engine_units: { en: "Engine units", ar: "وحدات محرك" },
    other: { en: "Other", ar: "أخرى" },
    uncategorized: { en: "Uncategorized", ar: "غير مصنّف" },
  };
  return labels[id]?.[locale] ?? id;
}

/** Live posted-sales mix by item category — not inventory valuation. */
export function ProductCategoriesChart({
  dateRange,
}: {
  dateRange?: DateRangeValue;
}) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const salesInvoices = useSalesInvoices();
  const [metric, setMetric] = useState<CategoryMetric>("value");
  const { data, legendItems, centerPrimary, centerSecondary, tooltipFormatter } =
    useMemo(() => {
      void salesInvoices;
      // Match SSR + first client paint (seed/localStorage diverge until mount).
      const ranked = mounted
        ? buildSalesDistributionByCategory(dateRange).slice(0, 6)
        : [];

      const total =
        metric === "quantity"
          ? ranked.reduce((s, r) => s + r.quantity, 0)
          : ranked.reduce((s, r) => s + r.valueEgp, 0);

      if (total <= 0 || ranked.length === 0) {
        return {
          data: [],
          legendItems: [],
          centerPrimary: "0",
          centerSecondary: td(
            locale,
            metric === "quantity" ? "chart.totalItems" : "chart.totalValue",
          ),
          tooltipFormatter: (value: number) => formatCount(value, locale),
        };
      }

      const mapped = ranked.map((row, i) => {
        const raw = metric === "quantity" ? row.quantity : row.valueEgp;
        const pct = Math.round((raw / total) * 100);
        return {
          id: row.id,
          name: categoryLabel(row.id, locale),
          value: raw,
          color: CATEGORY_COLORS[i % CATEGORY_COLORS.length]!,
          pct,
        };
      });

      return {
        data: mapped,
        legendItems: mapped.map((c) => ({
          id: c.id,
          label: c.name,
          color: c.color,
          value: `${c.pct}%`,
        })),
        centerPrimary:
          metric === "quantity"
            ? formatCount(total, locale)
            : total >= 1_000_000
              ? formatEgpCompact(total, locale)
              : formatEgp(total, locale),
        centerSecondary: td(
          locale,
          metric === "quantity" ? "chart.totalItems" : "chart.totalValue",
        ),
        tooltipFormatter:
          metric === "quantity"
            ? (value: number) => formatCount(value, locale)
            : (value: number) => formatEgp(value, locale),
      };
    }, [mounted, salesInvoices, dateRange, locale, metric]);

  const metricOptions = [
    { value: "value" as const, label: td(locale, "chart.byValue") },
    { value: "quantity" as const, label: td(locale, "chart.byQuantity") },
  ];

  return (
    <DashboardCard
      title={td(locale, "chart.topCategories")}
      href="/reports/sales"
      hrefLabel={`${td(locale, "dash.goTo")} ${td(locale, "chart.topCategories")}`}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
      action={
        <ChartMenuSelect
          label={td(locale, "chart.metricMenu")}
          value={metric}
          options={metricOptions}
          onChange={setMetric}
          tone="default"
        />
      }
    >
      {data.length === 0 ? (
        <div className="flex min-h-0 w-full flex-1 items-center gap-3 px-1">
          {/* Preserve reference donut+legend geometry while empty. */}
          <div className="relative size-[112px] shrink-0 lg:size-[124px]" aria-hidden>
            <svg viewBox="0 0 128 128" className="size-full -rotate-90">
              <circle
                cx="64"
                cy="64"
                r="42"
                fill="none"
                stroke="color-mix(in srgb, var(--am-blue-700) 14%, var(--am-surface-page))"
                strokeWidth="14"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[15px] font-bold tabular-nums text-[var(--am-text-primary)]">
                0
              </span>
              <span className="mt-0.5 max-w-[5.5rem] text-[10px] font-medium text-[var(--am-text-secondary)]">
                {centerSecondary}
              </span>
            </div>
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-[11.5px] font-medium leading-snug text-[var(--am-text-secondary)]">
              {td(locale, "chart.categoriesEmpty")}
            </p>
            <ul className="space-y-1" aria-hidden>
              {[0.55, 0.42, 0.36, 0.28].map((w, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{
                      background: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
                      opacity: 0.45,
                    }}
                  />
                  <span
                    className="h-2 rounded-sm bg-[var(--am-border-default)]"
                    style={{ width: `${w * 100}%` }}
                  />
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <DonutChartPanel
          data={data}
          legendItems={legendItems}
          centerPrimary={centerPrimary}
          centerSecondary={centerSecondary}
          tooltipFormatter={tooltipFormatter}
          size="md"
          legendStart
          fillHeight
          className="w-full flex-1 min-h-0"
        />
      )}
    </DashboardCard>
  );
}
