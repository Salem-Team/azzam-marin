"use client";

import { AlertsOverview } from "@/components/alerts/alerts-overview";
import { PageFrame } from "@/components/layout/page-frame";
import { ToastProvider } from "@/components/ui/toast";

/** `/alerts` — TA2-SAN dashboard-style alert center (rules, live alerts, follow-up). */
export function AlertsWorkspace() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <AlertsOverview />
      </PageFrame>
    </ToastProvider>
  );
}
