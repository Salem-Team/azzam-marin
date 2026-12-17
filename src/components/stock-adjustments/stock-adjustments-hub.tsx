"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { PageFrame } from "@/components/layout/page-frame";
import { StockAdjustmentsOverview } from "@/components/stock-adjustments/stock-adjustments-overview";
import { StockOpDialog } from "@/components/stock-adjustments/stock-op-dialog";
import { ToastProvider } from "@/components/ui/toast";
import { parseStockOpMode, type StockOpMode } from "@/lib/inventory/stock-adjustments-hub";

type DialogState = { mode: StockOpMode; warehouseId?: string; key: number } | null;

/**
 * `/stock-adjustments` — dashboard hub + operation popup (Annex 01 §5 عمليات المخزون).
 * Deep link `?mode=receive|issue|adjust|opening&warehouseId=ID` opens the popup preselected.
 */
function StockAdjustmentsHubInner() {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [dialog, setDialog] = useState<DialogState>(() => {
    const mode = parseStockOpMode(search.get("mode"));
    if (!mode) return null;
    return { mode, warehouseId: search.get("warehouseId")?.trim() || undefined, key: 0 };
  });

  function close() {
    setDialog(null);
    if (search.get("mode") || search.get("warehouseId")) router.replace(pathname, { scroll: false });
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <StockAdjustmentsOverview onNew={(mode) => setDialog((d) => ({ mode: mode ?? "receive", key: (d?.key ?? 0) + 1 }))} />
      {dialog ? <StockOpDialog key={dialog.key} initialMode={dialog.mode} initialWarehouseId={dialog.warehouseId} onClose={close} /> : null}
    </PageFrame>
  );
}

export function StockAdjustmentsHub() {
  return (
    <ToastProvider>
      <StockAdjustmentsHubInner />
    </ToastProvider>
  );
}
