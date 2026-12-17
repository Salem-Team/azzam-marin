"use client";

import { PageFrame } from "@/components/layout/page-frame";
import { PartnersOverview } from "@/components/partners/partners-overview";
import { ToastProvider } from "@/components/ui/toast";

/** `/partners` — TA2-PIC dashboard-style overview (capital, ownership, allocation). */
export function PartnersWorkspace() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <PartnersOverview />
      </PageFrame>
    </ToastProvider>
  );
}
