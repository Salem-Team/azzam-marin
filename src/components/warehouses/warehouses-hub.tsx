"use client";

import { useState } from "react";

import { PageFrame } from "@/components/layout/page-frame";
import { ToastProvider } from "@/components/ui/toast";
import { WarehouseDialogs, type WarehouseDialogState } from "@/components/warehouses/warehouse-dialogs";
import { WarehousesOverview } from "@/components/warehouses/warehouses-overview";

/** `/warehouses` — dashboard-style hub (Annex 01 §5 إدارة المخازن والمخزون). */
export function WarehousesHub() {
  const [dialog, setDialog] = useState<WarehouseDialogState>(null);
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <WarehousesOverview
          onAdd={() => setDialog({ type: "create" })}
          handlers={{
            onEdit: (warehouse) => setDialog({ type: "edit", warehouse }),
            onToggleStatus: (warehouse) => setDialog({ type: "status", warehouse }),
            onDelete: (warehouse) => setDialog({ type: "delete", warehouse }),
          }}
        />
        <WarehouseDialogs state={dialog} onChange={setDialog} />
      </PageFrame>
    </ToastProvider>
  );
}
