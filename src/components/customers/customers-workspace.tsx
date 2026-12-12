"use client";

import { PageFrame } from "@/components/layout/page-frame";
import { CustomersOverview } from "@/components/customers/customers-overview";
import { ToastProvider } from "@/components/ui/toast";

/** `/customers` — dashboard-style customers hub (TA-08 / TA-10-03 / TA2-PFI-02). */
export function CustomersWorkspace() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <CustomersOverview />
      </PageFrame>
    </ToastProvider>
  );
}
