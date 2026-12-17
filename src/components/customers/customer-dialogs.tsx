"use client";

import { useRef, useState } from "react";
import { CheckCircle2, CircleAlert, Download, FileUp, Trash2 } from "lucide-react";

import { CustomerFormDialog } from "@/components/customers/customer-form-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { tcu, type CustomersKey } from "@/i18n/customers";
import { cn } from "@/lib/cn";
import {
  commitCustomersImport,
  customersCsvTemplate,
  previewCustomersCsv,
  type CustomerImportPreview,
} from "@/lib/customers-csv-import";
import { customerDocumentCount, deleteCustomerIfUnused } from "@/lib/customers-hub";
import {
  getCustomerById,
  setCustomerStatus,
} from "@/lib/customers-store";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

export type CustomerDialogKind = "create" | "edit" | "delete" | "import";

function FooterButtons({
  onCancel,
  onConfirm,
  confirmLabel,
  danger,
  disabled,
}: {
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel: string;
  danger?: boolean;
  disabled?: boolean;
}) {
  const { locale } = useLocale();
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onCancel}>
        {tcu(locale, "cu.f.cancel")}
      </button>
      <button
        type="button"
        className={cn(
          "am-btn am-focus-ring",
          danger ? "bg-[var(--am-danger-600)] text-white hover:brightness-95" : "am-btn--primary",
        )}
        onClick={onConfirm}
        disabled={disabled}
      >
        {confirmLabel}
      </button>
    </div>
  );
}

/* ─────────────────────────── Delete (guarded) ─────────────────────────── */

function DeleteCustomerDialog({
  customerId,
  onClose,
  onDeleted,
}: {
  customerId: string;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const customer = getCustomerById(customerId);
  const [docCount] = useState(() => customerDocumentCount(customerId));
  if (!customer) return null;
  const blocked = docCount > 0;
  const name = locale === "ar" ? customer.nameAr : customer.nameEn;

  function confirm() {
    if (blocked) {
      setCustomerStatus(customerId, "inactive");
      toast.push(tcu(locale, "cu.toast.status"));
      onClose();
      return;
    }
    const result = deleteCustomerIfUnused(customerId);
    if (result === "deleted") {
      toast.push(tcu(locale, "cu.toast.deleted"));
      onClose();
      onDeleted?.();
    } else {
      onClose();
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="md"
      title={tcu(locale, "cu.del.title")}
      footer={
        <FooterButtons
          onCancel={onClose}
          onConfirm={confirm}
          danger={!blocked}
          disabled={blocked && customer.status === "inactive"}
          confirmLabel={tcu(locale, blocked ? "cu.del.deactivate" : "cu.del.delete")}
        />
      }
    >
      <div className="flex gap-3">
        <span
          className={cn(
            "inline-flex size-10 shrink-0 items-center justify-center rounded-full",
            blocked
              ? "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
              : "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
          )}
        >
          {blocked ? <CircleAlert className="size-5" aria-hidden /> : <Trash2 className="size-5" aria-hidden />}
        </span>
        <div className="min-w-0">
          <p className="text-[13.5px] font-bold text-[var(--am-text-primary)]">
            {name} <span className="font-mono text-[12px] font-semibold text-[var(--am-text-muted)]" dir="ltr">{customer.code}</span>
          </p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--am-text-secondary)]">
            {tcu(locale, blocked ? "cu.del.blocked" : "cu.del.confirm")}
          </p>
          {blocked ? (
            <p className="mt-2 text-[12px] font-semibold text-[var(--am-text-primary)]">
              {formatCount(docCount, locale)} {tcu(locale, "cu.del.documents")}
            </p>
          ) : null}
        </div>
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Import (CSV) ─────────────────────────── */

function ImportCustomersDialog({ onClose }: { onClose: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<CustomerImportPreview | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    setPreview(previewCustomersCsv(await file.text()));
  }

  function commit() {
    if (!preview?.ok) return;
    const { created } = commitCustomersImport(preview);
    toast.push(`${formatCount(created, locale)} ${tcu(locale, "cu.toast.imported")}`);
    onClose();
  }

  const skipped = preview ? preview.rows.length - preview.validCount : 0;

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="lg"
      title={tcu(locale, "cu.imp.title")}
      footer={
        <FooterButtons
          onCancel={onClose}
          onConfirm={commit}
          disabled={!preview?.ok}
          confirmLabel={
            preview?.ok
              ? `${tcu(locale, "cu.imp.commit")} (${formatCount(preview.validCount, locale)})`
              : tcu(locale, "cu.imp.commit")
          }
        />
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            // The visible button opens this picker; keep the hidden input out of tab order and the a11y tree.
            tabIndex={-1}
            aria-hidden
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => inputRef.current?.click()}>
            <FileUp className="size-4" aria-hidden />
            {tcu(locale, "cu.imp.pick")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary am-focus-ring"
            onClick={() => downloadCsvFile(customersCsvTemplate(locale), "azzam-marine-customers-template.csv")}
          >
            <Download className="size-4" aria-hidden />
            {tcu(locale, "cu.imp.template")}
          </button>
          {fileName ? (
            <span className="truncate text-[12px] font-medium text-[var(--am-text-secondary)]" dir="ltr">
              {fileName}
            </span>
          ) : null}
        </div>

        {preview?.headerError ? (
          <p className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--am-danger-600)]">
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {tcu(locale, "cu.imp.headerError")}
          </p>
        ) : null}

        {preview && !preview.headerError ? (
          <>
            <div className="flex flex-wrap gap-2 text-[12px] font-semibold">
              <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] px-2.5 py-1 text-[var(--am-success-600)]">
                <CheckCircle2 className="size-3.5" aria-hidden />
                {formatCount(preview.validCount, locale)} {tcu(locale, "cu.imp.ready")}
              </span>
              {skipped > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] px-2.5 py-1 text-[var(--am-warning-600)]">
                  <CircleAlert className="size-3.5" aria-hidden />
                  {formatCount(skipped, locale)} {tcu(locale, "cu.imp.skipped")}
                </span>
              ) : null}
            </div>
            <div className="max-h-[320px] overflow-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]">
              <table className="am-table w-full min-w-[520px] text-[12px]">
                <thead className="sticky top-0 bg-[var(--am-surface-page)]">
                  <tr>
                    <th className="px-2.5 py-2 text-start">{tcu(locale, "cu.imp.line")}</th>
                    <th className="px-2.5 py-2 text-start">{tcu(locale, "cu.table.code")}</th>
                    <th className="px-2.5 py-2 text-start">{tcu(locale, "cu.table.customer")}</th>
                    <th className="px-2.5 py-2 text-start">{tcu(locale, "cu.table.phone")}</th>
                    <th className="px-2.5 py-2 text-start">{tcu(locale, "cu.table.status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((r) => (
                    <tr key={r.line} className="border-t border-[var(--am-border-default)]">
                      <td className="px-2.5 py-1.5 tabular-nums" dir="ltr">
                        {r.line}
                      </td>
                      <td className="px-2.5 py-1.5 font-mono" dir="ltr">
                        {r.values.code || "—"}
                      </td>
                      <td className="px-2.5 py-1.5 font-semibold">{locale === "ar" ? r.values.nameAr : r.values.nameEn}</td>
                      <td className="px-2.5 py-1.5" dir="ltr">
                        {r.values.phone || "—"}
                      </td>
                      <td className="px-2.5 py-1.5">
                        {r.issues.length === 0 ? (
                          <span className="font-semibold text-[var(--am-success-600)]">{tcu(locale, "cu.imp.ok")}</span>
                        ) : (
                          <span className="font-semibold text-[var(--am-danger-600)]">
                            {r.issues.map((i) => tcu(locale, `cu.imp.issue.${i}` as CustomersKey)).join(" · ")}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Host ─────────────────────────── */

export function CustomerDialogs({
  kind,
  customerId,
  onClose,
  onSaved,
  onDeleted,
}: {
  kind: CustomerDialogKind | null;
  customerId?: string;
  onClose: () => void;
  onSaved?: (id: string) => void;
  onDeleted?: () => void;
}) {
  if (kind === "create") return <CustomerFormDialog onClose={onClose} onSaved={onSaved} />;
  if (kind === "edit" && customerId)
    return <CustomerFormDialog key={customerId} customerId={customerId} onClose={onClose} onSaved={onSaved} />;
  if (kind === "delete" && customerId)
    return <DeleteCustomerDialog key={customerId} customerId={customerId} onClose={onClose} onDeleted={onDeleted} />;
  if (kind === "import") return <ImportCustomersDialog onClose={onClose} />;
  return null;
}
