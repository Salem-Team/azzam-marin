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
import { StocktakingOpsCard } from "@/components/dashboard/stocktaking-ops-card";
import { resolveDatePreset, type DateRangeValue } from "@/lib/date-range";

export function DashboardHome() {
  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("last30"),
  );

  return (
    <div className="am-dash-home relative flex w-full min-h-0 min-w-0 flex-1 flex-col gap-3 lg:gap-3.5">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1]">
        <DashboardWelcome value={period} onChange={setPeriod} />
        <div className="relative z-10 -mt-5 px-0">
          <DashboardKpiRow period={period} />
        </div>
      </div>

      <div className="relative z-[1]">
        <StocktakingOpsCard period={period} />
      </div>

      <div className="am-dash-mid-grid relative z-[1]">
        <div className="min-w-0 [&_>_*]:h-full">
          <ProductCategoriesChart />
        </div>
        <div className="min-w-0 [&_>_*]:h-full">
          <SalesTrendChart />
        </div>
        <div className="min-w-0 [&_>_*]:h-full">
          <QuickShortcutsCard />
        </div>
      </div>

      <div className="am-dash-bottom-grid relative z-[1]">
        <div className="min-w-0 w-full">
          <RecentOperationsCard period={period} />
        </div>
        <div className="min-w-0 w-full">
          <ShipmentStatusCard />
        </div>
        <div className="min-w-0 w-full">
          <ExchangeRatesCard />
        </div>
      </div>
    </div>
  );
}
