"use client";

import { PageFrame } from "@/components/layout/page-frame";
import { PriceHistoryOverview } from "@/components/pricing/price-history/price-history-overview";
import { ToastProvider } from "@/components/ui/toast";

/** `/price-history` — dashboard-style hub for the price & FX change log (Annex 01 §31, TA-31-*). */
export function PriceHistoryHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <PriceHistoryOverview />
      </PageFrame>
    </ToastProvider>
  );
}
