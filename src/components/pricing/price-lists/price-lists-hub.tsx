"use client";

import { PageFrame } from "@/components/layout/page-frame";
import { PriceListsOverview } from "@/components/pricing/price-lists/price-lists-overview";
import { ToastProvider } from "@/components/ui/toast";

/** `/price-lists` — dashboard-style hub (Annex 01 §27, §29–§31). */
export function PriceListsHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <PriceListsOverview />
      </PageFrame>
    </ToastProvider>
  );
}
