"use client";

import { ApprovalsOverview } from "@/components/approvals/approvals-overview";
import { PageFrame } from "@/components/layout/page-frame";
import { ToastProvider } from "@/components/ui/toast";

/** `/approvals` — TA2-APW dashboard-style overview (rules, requests, reports). */
export function ApprovalsWorkspace() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <ApprovalsOverview />
      </PageFrame>
    </ToastProvider>
  );
}
