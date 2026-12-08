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

/**
 * Exact reference composition (visual positions measured from the mockup):
 *
 * Mid (LTR left→right): Distribution | Trend | Quick Actions
 *   → RTL DOM first=right: Quick → Trend → Distribution
 *
 * Bottom (LTR left→right): Recent Ops | Shipments | Exchange Rates
 *   → RTL DOM first=right: Exchange → Shipments → Recent
 */
export function DashboardHome() {
  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("last30"),
  );

  return (
    <div className="am-dash-home relative flex w-full min-h-0 min-w-0 flex-1 flex-col gap-3 lg:gap-3">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1]">
        <DashboardWelcome value={period} onChange={setPeriod} />
        <div className="relative z-10 -mt-4 px-0 sm:-mt-[18px]">
          <DashboardKpiRow period={period} />
        </div>
      </div>

      <div className="am-dash-mid-grid relative z-[1]">
        {/* RTL col1 = RIGHT → Quick Actions */}
        <div className="min-w-0 [&_>_*]:h-full" data-dash-slot="quick-actions">
          <QuickShortcutsCard />
        </div>
        {/* RTL col2 = CENTER → Trend */}
        <div className="min-w-0 [&_>_*]:h-full" data-dash-slot="sales-trend">
          <SalesTrendChart dateRange={period} />
        </div>
        {/* RTL col3 = LEFT → Distribution */}
        <div
          className="min-w-0 [&_>_*]:h-full"
          data-dash-slot="sales-distribution"
        >
          <ProductCategoriesChart />
        </div>
      </div>

      <div className="am-dash-bottom-grid relative z-[1]">
        {/* RTL col1 = RIGHT → Exchange Rates (reference right-most) */}
        <div className="min-w-0 w-full" data-dash-slot="exchange-rates">
          <ExchangeRatesCard />
        </div>
        {/* RTL col2 = CENTER → Shipments */}
        <div className="min-w-0 w-full" data-dash-slot="shipments">
          <ShipmentStatusCard />
        </div>
        {/* RTL col3 = LEFT → Recent Transactions */}
        <div className="min-w-0 w-full" data-dash-slot="recent-ops">
          <RecentOperationsCard period={period} />
        </div>
      </div>
    </div>
  );
}
