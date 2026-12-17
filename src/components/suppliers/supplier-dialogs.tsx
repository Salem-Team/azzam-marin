"use client";

import { useState } from "react";
import { Upload } from "lucide-react";

import { SupplierFormDialog } from "@/components/suppliers/supplier-form-dialog";
import { SupplierRemoveDialog } from "@/components/suppliers/supplier-remove-dialog";
import { SupplierStatusDialog } from "@/components/suppliers/supplier-status-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { tsh } from "@/i18n/suppliers-hub";
import {
  createSupplier,
  getLastSupplierPersistError,
  planSupplierRemoval,
  removeSupplier,
  setSupplierStatus,
  updateSupplier,
  useSuppliers,
} from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";
import type { SupplierFormValues, SupplierRecord } from "@/types/supplier";

export type SupplierDialogKind = "create" | "edit" | "remove" | "status" | "import";

/**
 * Supplier master-data dialogs shared by the hub and the supplier file.
 * Business rules stay in the store: delete only without history, otherwise
 * the supplier is deactivated so purchasing / AP links remain (append-only).
 */
export function SupplierDialogs({
  kind,
  supplierId,
  onClose,
  onDeleted,
}: {
  kind: SupplierDialogKind | null;
  supplierId?: string;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const suppliers = useSuppliers();
  const [submitting, setSubmitting] = useState(false);
  const supplier = supplierId ? (suppliers.find((s) => s.id === supplierId) ?? null) : null;
  const removePlan = kind === "remove" && supplier ? planSupplierRemoval(supplier.id) : null;

  function notifySaved(key: "sh.toast.created" | "sh.toast.updated") {
    if (getLastSupplierPersistError()) toast.push(tsh(locale, "sh.toast.persistError"), "error");
    else toast.push(tsh(locale, key));
  }

  function handleCreate(values: SupplierFormValues): SupplierRecord {
    const created = createSupplier(values);
    notifySaved("sh.toast.created");
    return created;
  }

  function handleEdit(values: SupplierFormValues): SupplierRecord {
    if (!supplier) throw new Error("not-found");
    const updated = updateSupplier(supplier.id, values);
    if (!updated) throw new Error("not-found");
    notifySaved("sh.toast.updated");
    return updated;
  }

  function confirmStatus() {
    if (!supplier || submitting) return;
    setSubmitting(true);
    try {
      const next = supplier.status === "active" ? "inactive" : "active";
      setSupplierStatus(supplier.id, next);
      toast.push(tsh(locale, next === "active" ? "sh.toast.activated" : "sh.toast.deactivated"));
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  function confirmRemove() {
    if (!supplier || submitting) return;
    setSubmitting(true);
    try {
      const result = removeSupplier(supplier.id);
      if (!result.ok) {
        toast.push(tsh(locale, "sh.toast.error"), "error");
        return;
      }
      toast.push(tsh(locale, result.mode === "delete" ? "sh.toast.deleted" : "sh.toast.deactivated"));
      onClose();
      if (result.mode === "delete") onDeleted?.();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {kind === "create" ? (
        <SupplierFormDialog key="supplier-create" mode="create" onClose={onClose} onSubmit={handleCreate} />
      ) : null}

      {kind === "edit" && supplier ? (
        <SupplierFormDialog
          key={`supplier-edit-${supplier.id}`}
          mode="edit"
          supplier={supplier}
          onClose={onClose}
          onSubmit={handleEdit}
        />
      ) : null}

      <SupplierRemoveDialog
        open={kind === "remove" && supplier != null}
        locale={locale}
        supplier={supplier}
        plan={removePlan}
        submitting={submitting}
        onClose={onClose}
        onConfirm={confirmRemove}
      />

      <SupplierStatusDialog
        open={kind === "status" && supplier != null}
        locale={locale}
        supplier={supplier}
        nextStatus={supplier ? (supplier.status === "active" ? "inactive" : "active") : null}
        submitting={submitting}
        onClose={onClose}
        onConfirm={confirmStatus}
      />

      <ModalDialog
        open={kind === "import"}
        onClose={onClose}
        title={tsh(locale, "sh.importTitle")}
        variant="brand"
        icon={<Upload className="size-4" aria-hidden />}
        size="md"
        footer={
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onClose}>
            {tsh(locale, "sh.close")}
          </button>
        }
      >
        <p className="text-[13px] leading-relaxed text-[var(--am-text-secondary)]">{tsh(locale, "sh.importBody")}</p>
      </ModalDialog>
    </>
  );
}
