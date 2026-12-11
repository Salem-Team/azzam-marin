"use client";

import { PageFrame } from "@/components/layout/page-frame";
import { SalesInvoicesOverview } from "@/components/sales/sales-invoices-overview";
import { ToastProvider } from "@/components/ui/toast";

/** `/sales-invoices` — dashboard-style hub (Annex 01 §9.2, Annex 02 PFI / APW). */
export function SalesInvoicesDirectory() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <SalesInvoicesOverview />
      </PageFrame>
    </ToastProvider>
  );
}
