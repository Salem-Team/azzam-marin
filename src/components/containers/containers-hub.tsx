"use client";

import { ContainersOverview } from "@/components/containers/containers-overview";
import { PageFrame } from "@/components/layout/page-frame";
import { ToastProvider } from "@/components/ui/toast";

/** `/containers` — dashboard-style hub (Annex 02 Module 06 · TA2-CSM-01…06, Annex 01 §6.2). */
export function ContainersHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <ContainersOverview />
      </PageFrame>
    </ToastProvider>
  );
}
