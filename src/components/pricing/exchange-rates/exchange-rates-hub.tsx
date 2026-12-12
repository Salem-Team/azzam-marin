"use client";

import { PageFrame } from "@/components/layout/page-frame";
import { ExchangeRatesOverview } from "@/components/pricing/exchange-rates/exchange-rates-overview";
import { ToastProvider } from "@/components/ui/toast";

/** `/exchange-rates` — dashboard-style hub (Annex 01 §28, TA-28-*; §29 TA-29-01). */
export function ExchangeRatesHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <ExchangeRatesOverview />
      </PageFrame>
    </ToastProvider>
  );
}
