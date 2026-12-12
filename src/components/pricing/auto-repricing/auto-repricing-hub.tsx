"use client";

import { PageFrame } from "@/components/layout/page-frame";
import { AutoRepricingOverview } from "@/components/pricing/auto-repricing/auto-repricing-overview";
import { ToastProvider } from "@/components/ui/toast";

/** `/automatic-repricing` — dashboard-style hub (Annex 01 §29, §27). */
export function AutoRepricingHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <AutoRepricingOverview />
      </PageFrame>
    </ToastProvider>
  );
}
