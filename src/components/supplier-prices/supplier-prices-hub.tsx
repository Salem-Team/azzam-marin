"use client";

import { PageFrame } from "@/components/layout/page-frame";
import { SupplierPricesOverview } from "@/components/supplier-prices/supplier-prices-overview";
import { ToastProvider } from "@/components/ui/toast";

/** `/supplier-purchase-prices` — dashboard-style hub (Annex 02 Module 11, TA2-SPH-*). */
export function SupplierPricesHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <SupplierPricesOverview />
      </PageFrame>
    </ToastProvider>
  );
}
