"use client";

import { PageFrame } from "@/components/layout/page-frame";
import { BulkUpdatesOverview } from "@/components/pricing/bulk-updates/bulk-updates-overview";
import { ToastProvider } from "@/components/ui/toast";

/** `/bulk-price-updates` — dashboard-style hub (Annex 01 §30, TA-30-*). */
export function BulkUpdatesHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <BulkUpdatesOverview />
      </PageFrame>
    </ToastProvider>
  );
}
