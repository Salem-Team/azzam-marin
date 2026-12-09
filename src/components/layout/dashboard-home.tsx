"use client";

import { useState } from "react";

import { DashboardWelcome } from "@/components/dashboard/dashboard-welcome";
import { DashboardKpiRow } from "@/components/dashboard/dashboard-kpi-card";
import { ExchangeRatesCard } from "@/components/dashboard/exchange-rates-card";
import { ProductCategoriesChart } from "@/components/dashboard/product-categories-chart";
import { QuickShortcutsCard } from "@/components/dashboard/quick-shortcuts-card";
import { RecentOperationsCard } from "@/components/dashboard/recent-operations-card";
import { SalesTrendChart } from "@/components/dashboard/sales-trend-chart";
import { ShipmentStatusCard } from "@/components/dashboard/shipment-status-card";
import { resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { useLocale } from "@/providers/locale-provider";

/**
 * Exact reference composition from the uploaded mockup crop:
 *
 * Visual LTR is forced with `dir="ltr"` on panel grids (do not rely on page RTL).
 *
 * Mid left→right: Distribution | Trend | Quick Actions
 * Bottom left→right: Recent Ops | Shipments | Exchange Rates
 * KPI left→right: Liquidity → Sales → Inventory → Profit → Shipments → Low Stock
 */
export function DashboardHome() {
  const { dir } = useLocale();
  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("last30"),
  );

  return (
    <div className="am-dash-home relative flex w-full min-h-0 min-w-0 flex-1 flex-col gap-2.5 lg:gap-3">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1]">
        <DashboardWelcome value={period} onChange={setPeriod} />
        <div className="relative z-10 -mt-3 px-0 sm:-mt-4">
          <DashboardKpiRow period={period} />
        </div>
      </div>

      <div className="am-dash-mid-grid relative z-[1]" dir="ltr">
        <div
          className="min-w-0 [&_>_*]:h-full"
          dir={dir}
          data-dash-slot="sales-distribution"
        >
          <ProductCategoriesChart dateRange={period} />
        </div>
        <div
          className="min-w-0 [&_>_*]:h-full"
          dir={dir}
          data-dash-slot="sales-trend"
        >
          <SalesTrendChart dateRange={period} />
        </div>
        <div
          className="min-w-0 [&_>_*]:h-full"
          dir={dir}
          data-dash-slot="quick-actions"
        >
          <QuickShortcutsCard />
        </div>
      </div>

      <div className="am-dash-bottom-grid relative z-[1]" dir="ltr">
        <div className="min-w-0 w-full" dir={dir} data-dash-slot="recent-ops">
          <RecentOperationsCard period={period} />
        </div>
        <div className="min-w-0 w-full" dir={dir} data-dash-slot="shipments">
          <ShipmentStatusCard />
        </div>
        <div className="min-w-0 w-full" dir={dir} data-dash-slot="exchange-rates">
          <ExchangeRatesCard />
        </div>
      </div>
    </div>
  );
}
