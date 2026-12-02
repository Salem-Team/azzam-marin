import { Suspense } from "react";

import { StockAdjustmentsDirectory } from "@/components/inventory/stock-adjustments-directory";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";

function Fallback() {
  return (
    <PageFrame className="am-page--flow">
      <PageSurface
        fill={false}
        className="min-h-[240px] animate-pulse bg-[color-mix(in_srgb,var(--am-surface-page)_60%,var(--am-surface-raised))]"
        aria-hidden
      >
        <span className="sr-only">Loading</span>
      </PageSurface>
    </PageFrame>
  );
}

export default function StockAdjustmentsPage() {
  return (
    <Suspense fallback={<Fallback />}>
      <StockAdjustmentsDirectory />
    </Suspense>
  );
}
