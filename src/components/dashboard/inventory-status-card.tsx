"use client";

import { Warehouse } from "lucide-react";
import { useMemo } from "react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { ViewAllLink } from "@/components/dashboard/view-all-link";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { td, type DashboardKey } from "@/i18n/dashboard";
import { buildInventoryStatusSlices } from "@/lib/inventory-operations";
import { useWarehouseStock } from "@/lib/inventory-stock-store";
import { useItems } from "@/lib/items-store";
import { useLocale } from "@/providers/locale-provider";

export function InventoryStatusCard() {
  const { locale } = useLocale();
  const tag = locale === "ar" ? "ar-EG" : "en-US";
  const balances = useWarehouseStock();
  const items = useItems();

  const slices = useMemo(
    () => buildInventoryStatusSlices(balances, items),
    [balances, items],
  );

  const rows = [
    {
      id: "available",
      labelKey: "inv.inStock" as DashboardKey,
      count: slices.available,
      color: AM_CHART_PALETTE.positive,
    },
    {
      id: "low",
      labelKey: "inv.lowStock" as DashboardKey,
      count: slices.low,
      color: AM_CHART_PALETTE.warning,
    },
    {
      id: "out",
      labelKey: "inv.outOfStock" as DashboardKey,
      count: slices.out,
      color: AM_CHART_PALETTE.negative,
    },
  ];

  const total = slices.totalRows;
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

  const data = rows.map((row) => ({
    id: row.id,
    name: td(locale, row.labelKey),
    value: row.count,
    color: row.color,
  }));

  const legendItems = rows.map((row) => ({
    id: row.id,
    label: td(locale, row.labelKey),
    color: row.color,
    value: (
      <>
        <span className="font-semibold">{row.count.toLocaleString(tag)}</span>
        <span className="ms-1 font-medium text-[var(--am-text-secondary)]">
          ({pct(row.count)}%)
        </span>
      </>
    ),
  }));

  return (
    <DashboardCard
      title={td(locale, "chart.inventoryStatus")}
      href="/warehouses"
      hrefLabel={`${td(locale, "dash.goTo")} ${td(locale, "chart.inventoryStatus")}`}
      icon={<Warehouse className="size-3.5" aria-hidden />}
      bodyClassName="flex flex-1 flex-col justify-center"
      action={<ViewAllLink href="/warehouses" label={td(locale, "po.viewAll")} />}
    >
      {total === 0 ? (
        <p className="px-1 py-6 text-center text-[12.5px] text-[var(--am-text-secondary)]">
          {locale === "ar"
            ? "لا توجد أرصدة دفتر مخزون بعد."
            : "No ledger stock balances yet."}
        </p>
      ) : (
        <DonutChartPanel
          data={data}
          legendItems={legendItems}
          centerPrimary={total.toLocaleString(tag)}
          centerSecondary={td(locale, "chart.totalItems")}
          tooltipFormatter={(value, _name, payload) => {
            const row = rows.find((r) => r.id === payload.id);
            return row
              ? `${value.toLocaleString(tag)} (${pct(row.count)}%)`
              : value.toLocaleString(tag);
          }}
          size="sm"
        />
      )}
    </DashboardCard>
  );
}
