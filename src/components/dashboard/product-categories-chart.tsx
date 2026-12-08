"use client";

import { PieChart as PieIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { ChartMenuSelect } from "@/components/dashboard/chart-menu-select";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { td } from "@/i18n/dashboard";
import { resolveItemOnHand } from "@/lib/item-on-hand";
import { formatEgpCompact } from "@/lib/format";
import { useItems } from "@/lib/items-store";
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

/** Live catalog category mix — sellEgp value or ledger/demo on-hand qty. */
export function ProductCategoriesChart() {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const liveItems = useItems();
  const [metric, setMetric] = useState<CategoryMetric>("value");
  const tag = locale === "ar" ? "ar-EG" : "en-US";

  const { data, legendItems, centerPrimary, centerSecondary, tooltipFormatter } =
    useMemo(() => {
      // Match SSR + first client paint (seed/localStorage diverge until mount).
      const items = mounted ? liveItems : [];
      const buckets = new Map<
        ItemCategoryId,
        { value: number; quantity: number }
      >();
      for (const item of items) {
        if (item.status !== "active") continue;
        const cur = buckets.get(item.mainCategory) ?? {
          value: 0,
          quantity: 0,
        };
        // Ledger-only qty so chart aligns with Inventory Value KPI (no catalog-demo fill).
        const resolved = resolveItemOnHand(item);
        const qty =
          resolved.source === "ledger" ? Math.max(0, resolved.qty) : 0;
        cur.value += Math.max(0, item.sellEgp) * qty;
        cur.quantity += qty;
        buckets.set(item.mainCategory, cur);
      }

      const ranked = [...buckets.entries()]
        .map(([id, v]) => ({ id, ...v }))
        .sort((a, b) =>
          metric === "quantity"
            ? b.quantity - a.quantity
            : b.value - a.value,
        )
        .slice(0, 6);

      const total =
        metric === "quantity"
          ? ranked.reduce((s, r) => s + r.quantity, 0)
          : ranked.reduce((s, r) => s + r.value, 0);

      const mapped = ranked.map((row, i) => {
        const raw = metric === "quantity" ? row.quantity : row.value;
        const pct = total > 0 ? Math.round((raw / total) * 100) : 0;
        return {
          id: row.id,
          name: categoryLabel(row.id, locale),
          value: raw,
          color: CATEGORY_COLORS[i % CATEGORY_COLORS.length]!,
          pct,
        };
      });

      if (mapped.length === 0) {
        return {
          data: [],
          legendItems: [],
          centerPrimary: "0",
          centerSecondary: td(locale, "chart.totalItems"),
          tooltipFormatter: (value: number) => value.toLocaleString(tag),
        };
      }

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
            ? total.toLocaleString(tag)
            : formatEgpCompact(total, locale),
        centerSecondary: td(
          locale,
          metric === "quantity" ? "chart.totalItems" : "chart.totalValue",
        ),
        tooltipFormatter:
          metric === "quantity"
            ? (value: number) => value.toLocaleString(tag)
            : (value: number) => formatEgpCompact(value, locale),
      };
    }, [mounted, liveItems, locale, metric, tag]);

  const metricOptions = [
    { value: "value" as const, label: td(locale, "chart.byValue") },
    { value: "quantity" as const, label: td(locale, "chart.byQuantity") },
  ];

  return (
    <DashboardCard
      title={td(locale, "chart.topCategories")}
      href="/items"
      hrefLabel={`${td(locale, "dash.goTo")} ${td(locale, "chart.topCategories")}`}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="navy"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
      action={
        <ChartMenuSelect
          label={td(locale, "chart.metricMenu")}
          value={metric}
          options={metricOptions}
          onChange={setMetric}
          tone="onNavy"
        />
      }
    >
      {data.length === 0 ? (
        <p className="px-3 py-8 text-center text-[13px] text-[var(--am-text-secondary)]">
          {td(locale, "chart.topCategories")}
        </p>
      ) : (
        <DonutChartPanel
          data={data}
          legendItems={legendItems}
          centerPrimary={centerPrimary}
          centerSecondary={centerSecondary}
          tooltipFormatter={tooltipFormatter}
          size="md"
          className="w-full"
        />
      )}
    </DashboardCard>
  );
}
