"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { queueToastForNextPage, useToast } from "@/components/ui/toast";
import { WarehouseDeleteDialog } from "@/components/warehouses/warehouse-delete-dialog";
import { WarehouseFormDialog } from "@/components/warehouses/warehouse-form-dialog";
import { WarehouseStatusDialog } from "@/components/warehouses/warehouse-status-dialog";
import { twx } from "@/i18n/warehouses-hub";
import { summarizeWarehouseStock } from "@/lib/inventory-overview";
import { useStockMovements, useWarehouseStock } from "@/lib/inventory-stock-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { warehouseDetailsHref } from "@/lib/record-routes";
import { deleteWarehouse, setWarehouseStatus } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { WarehouseRecord } from "@/types/warehouse";

export type WarehouseDialogState =
  | { type: "create" }
  | { type: "edit"; warehouse: WarehouseRecord }
  | { type: "status"; warehouse: WarehouseRecord }
  | { type: "delete"; warehouse: WarehouseRecord }
  | null;

/**
 * Warehouse master mutations (Annex 01 §5 multi-warehouse management).
 * Delete is guarded by ledger stock / movements; deactivation is the safe path.
 * Every mutation stamps the session actor via `logClientActivity`.
 */
export function WarehouseDialogs({
  state,
  onChange,
  onDeleted,
  openCreatedRecord = true,
}: {
  state: WarehouseDialogState;
  onChange: (next: WarehouseDialogState) => void;
  onDeleted?: () => void;
  openCreatedRecord?: boolean;
}) {
  const { locale } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const balances = useWarehouseStock();
  const movements = useStockMovements();
  const [submitting, setSubmitting] = useState(false);
  const summary = useMemo(() => summarizeWarehouseStock(balances), [balances]);

  const target = state && state.type !== "create" ? state.warehouse : null;
  const stock = target ? summary.get(target.id) : undefined;
  const stockQty = stock?.totalQty ?? 0;
  const stockItems = stock?.distinctItems ?? 0;
  const hasMovements = target ? movements.some((m) => m.warehouseId === target.id || m.toWarehouseId === target.id) : false;
  const close = () => onChange(null);

  function log(w: WarehouseRecord, action: string, summaryEn: string, summaryAr: string) {
    try {
      logClientActivity({ entityType: "warehouse", entityId: w.id, action, summaryEn, summaryAr });
    } catch {
      /* activity must never abort the mutation */
    }
  }

  function confirmStatus() {
    if (!target) return;
    const next = target.status === "active" ? "inactive" : "active";
    setSubmitting(true);
    try {
      setWarehouseStatus(target.id, next);
      log(
        target,
        "status",
        `${next === "active" ? "Activated" : "Deactivated"} warehouse ${target.code}`,
        `${next === "active" ? "تفعيل" : "إيقاف"} المخزن ${target.code}`,
      );
      toast.push(twx(locale, next === "active" ? "whx.toast.activated" : "whx.toast.deactivated"));
      close();
    } catch {
      toast.push(twx(locale, "whx.toast.error"), "error");
    } finally {
      setSubmitting(false);
    }
  }

  function confirmDelete() {
    if (!target) return;
    if (stockItems > 0 || stockQty !== 0 || hasMovements) {
      toast.push(twx(locale, "whx.toast.deleteBlocked"), "error");
      return;
    }
    setSubmitting(true);
    try {
      deleteWarehouse(target.id);
      log(target, "delete", `Deleted warehouse ${target.code}`, `حذف المخزن ${target.code}`);
      toast.push(twx(locale, "whx.toast.deleted"));
      close();
      onDeleted?.();
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      toast.push(twx(locale, code === "has-stock" || code === "has-movements" ? "whx.toast.deleteBlocked" : "whx.toast.error"), "error");
    } finally {
      setSubmitting(false);
    }
  }

  const formOpen = state?.type === "create" || state?.type === "edit";

  return (
    <>
      <WarehouseFormDialog
        open={formOpen}
        editing={state?.type === "edit" ? state.warehouse : null}
        stock={state?.type === "edit" ? { totalQty: stockQty, distinctItems: stockItems } : null}
        onClose={close}
        onSaved={(_record, mode) => toast.push(twx(locale, mode === "create" ? "whx.toast.created" : "whx.toast.updated"))}
        onOpenRecord={(record) => {
          close();
          if (openCreatedRecord) {
            queueToastForNextPage(twx(locale, "whx.toast.created"));
            router.push(warehouseDetailsHref(record.id));
          }
        }}
      />

      <WarehouseStatusDialog
        open={state?.type === "status"}
        warehouse={state?.type === "status" ? state.warehouse : null}
        nextStatus={state?.type === "status" ? (state.warehouse.status === "active" ? "inactive" : "active") : null}
        stockQty={stockQty}
        stockItems={stockItems}
        submitting={submitting}
        onClose={close}
        onConfirm={confirmStatus}
      />

      <WarehouseDeleteDialog
        open={state?.type === "delete"}
        warehouse={state?.type === "delete" ? state.warehouse : null}
        stockQty={stockQty}
        stockItems={stockItems}
        submitting={submitting}
        onClose={close}
        onConfirm={confirmDelete}
        onDeactivateInstead={() => {
          if (state?.type === "delete") onChange({ type: "status", warehouse: state.warehouse });
        }}
      />
    </>
  );
}
