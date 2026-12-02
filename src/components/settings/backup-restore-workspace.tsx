"use client";

import { Download, Upload } from "lucide-react";
import { useRef, useState } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ts } from "@/i18n/settings";
import { to } from "@/i18n/ops";
import {
  applyBrowserBackup,
  exportBrowserBackup,
  validateBrowserBackup,
} from "@/lib/settings/browser-backup";
import { logClientActivity } from "@/lib/log-client-activity";
import { useLocale } from "@/providers/locale-provider";
import { todayIsoDate } from "@/lib/browser-entity-store";

function BackupInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingRaw, setPendingRaw] = useState<string | null>(null);
  const [pendingKeyCount, setPendingKeyCount] = useState(0);

  function handleExport() {
    const payload = exportBrowserBackup();
    if (!payload) {
      toast.push(ts(locale, "set.backup.importFailed"), "error");
      return;
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-browser-backup-${todayIsoDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(ts(locale, "set.backup.exported"));
    logClientActivity({
      entityType: "browser_backup",
      entityId: "export",
      action: "export",
      summaryEn: "Exported browser localStorage backup JSON",
      summaryAr: "تصدير نسخة JSON احتياطية لـ localStorage",
    });
  }

  function onFilePicked(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === "string" ? reader.result : "";
      const result = validateBrowserBackup(raw);
      if (!result.ok) {
        toast.push(ts(locale, "set.backup.invalidFile"), "error");
        return;
      }
      setPendingRaw(raw);
      setPendingKeyCount(result.keyCount);
      setConfirmOpen(true);
    };
    reader.readAsText(file);
  }

  function applyImport() {
    if (!pendingRaw) return;
    const result = validateBrowserBackup(pendingRaw);
    if (!result.ok) {
      toast.push(ts(locale, "set.backup.invalidFile"), "error");
      setConfirmOpen(false);
      return;
    }
    const ok = applyBrowserBackup(result.payload);
    setConfirmOpen(false);
    setPendingRaw(null);
    if (!ok) {
      toast.push(ts(locale, "set.backup.importFailed"), "error");
      return;
    }
    toast.push(ts(locale, "set.backup.importSuccess"));
    logClientActivity({
      entityType: "browser_backup",
      entityId: "import",
      action: "import",
      summaryEn: "Restored browser localStorage from JSON backup",
      summaryAr: "استعادة localStorage من نسخة JSON احتياطية",
    });
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div>
        <h1 className="am-text-page-title">{ts(locale, "set.backup.title")}</h1>
        <p className="mt-1 max-w-2xl text-[12px] text-[var(--am-text-secondary)]">
          {ts(locale, "set.backup.hint")}
        </p>
        <p className="mt-2 max-w-2xl text-[11px] text-[var(--am-text-tertiary)]">
          {ts(locale, "set.backup.browserOnly")}
        </p>
      </div>
      <PageSurface fill={false} className="flex flex-wrap gap-2 p-4">
        <button
          type="button"
          className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
          onClick={handleExport}
        >
          <Download className="size-3.5" aria-hidden />
          {ts(locale, "set.backup.export")}
        </button>
        <button
          type="button"
          className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="size-3.5" aria-hidden />
          {ts(locale, "set.backup.import")}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFilePicked(f);
            e.target.value = "";
          }}
        />
      </PageSurface>

      <ModalDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={ts(locale, "set.backup.importConfirm")}
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {ts(locale, "set.backup.importConfirmBody")}
        </p>
        <p className="mt-2 text-[12px] font-semibold">
          {ts(locale, "set.backup.keyCount")}:{" "}
          <span dir="ltr">{pendingKeyCount}</span>
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
            onClick={() => setConfirmOpen(false)}
          >
            {to(locale, "ops.cancel")}
          </button>
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-interaction)] px-4 text-[12.5px] font-semibold text-white"
            onClick={applyImport}
          >
            {ts(locale, "set.backup.import")}
          </button>
        </div>
      </ModalDialog>
    </PageFrame>
  );
}

export function BackupRestoreWorkspace() {
  return (
    <ToastProvider>
      <BackupInner />
    </ToastProvider>
  );
}