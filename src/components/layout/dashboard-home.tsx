"use client";

import { useEffect, useState } from "react";

import { DashboardWelcome } from "@/components/dashboard/dashboard-welcome";
import { DashboardKpiRow } from "@/components/dashboard/dashboard-kpi-card";
import { ExchangeRatesCard } from "@/components/dashboard/exchange-rates-card";
import { ProductCategoriesChart } from "@/components/dashboard/product-categories-chart";
import { QuickShortcutsCard } from "@/components/dashboard/quick-shortcuts-card";
import { RecentOperationsCard } from "@/components/dashboard/recent-operations-card";
import { SalesTrendChart } from "@/components/dashboard/sales-trend-chart";
import { ShipmentStatusCard } from "@/components/dashboard/shipment-status-card";
import { ensureDashboardReferenceSeed } from "@/lib/dashboard-reference-seed";
import { resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { useLocale } from "@/providers/locale-provider";

/**
 * Client-reference composition (visual LTR panel order, forced with dir=ltr):
 *
 * Banner → 6 KPIs (Liquidity … Low Stock, left→right)
 * Mid: Distribution | Trend | Quick Actions
 * Bottom: Recent Ops | Shipments | Exchange Rates
 *
 * Desktop locks into the shell main viewport so the full stack is visible
 * at the 1600×900 acceptance size without vertical overflow.
 */
export function DashboardHome() {
  const { dir } = useLocale();
  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("last30"),
  );

  // Store resets emit to subscribers — no local setState needed.
  useEffect(() => {
    ensureDashboardReferenceSeed();
  }, []);

  return (
    <div className="am-dash-home relative flex w-full min-w-0 flex-col">
      <div className="am-dash-waves" aria-hidden />

      <div className="am-dash-banner-block relative z-[1] shrink-0">
        <DashboardWelcome value={period} onChange={setPeriod} />
        <div className="am-dash-kpi-overlap relative z-10">
          <DashboardKpiRow period={period} />
        </div>
      </div>

      <div className="am-dash-mid-grid relative z-[1]" dir="ltr">
        <div
          className="min-w-0 min-h-0 [&_>_*]:h-full"
          dir={dir}
          data-dash-slot="sales-distribution"
        >
          <ProductCategoriesChart dateRange={period} />
        </div>
        <div
          className="min-w-0 min-h-0 [&_>_*]:h-full"
          dir={dir}
          data-dash-slot="sales-trend"
        >
          <SalesTrendChart dateRange={period} />
        </div>
        <div
          className="min-w-0 min-h-0 [&_>_*]:h-full"
          dir={dir}
          data-dash-slot="quick-actions"
        >
          <QuickShortcutsCard />
        </div>
      </div>

      <div className="am-dash-bottom-grid relative z-[1]" dir="ltr">
        <div
          className="min-h-0 min-w-0 h-full w-full [&_>_*]:h-full"
          dir={dir}
          data-dash-slot="recent-ops"
        >
          <RecentOperationsCard period={period} />
        </div>
        <div
          className="min-h-0 min-w-0 h-full w-full [&_>_*]:h-full"
          dir={dir}
          data-dash-slot="shipments"
        >
          <ShipmentStatusCard />
        </div>
        <div
          className="min-h-0 min-w-0 h-full w-full [&_>_*]:h-full"
          dir={dir}
          data-dash-slot="exchange-rates"
        >
          <ExchangeRatesCard />
        </div>
      </div>
    </div>
  );
}
