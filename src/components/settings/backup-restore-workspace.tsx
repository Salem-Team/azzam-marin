"use client";

import { Download, FlaskConical, LogOut, Trash2, TriangleAlert, Upload } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ts } from "@/i18n/settings";
import { to } from "@/i18n/ops";
import {
  applyBrowserBackup,
  browserBackupToCsv,
  exportBrowserBackup,
  validateBrowserBackup,
} from "@/lib/settings/browser-backup";
import {
  DemoDataError,
  cleanLegacyDemoRecords,
  enterDemoWorkspace,
  exitDemoWorkspace,
  previewDemoExit,
  useActiveWorkspace,
  useLegacyDemoRecordsPresent,
  type DemoExitReport,
} from "@/lib/demo-data";
import { signalAllTabsReload } from "@/lib/storage-workspace";
import { logClientActivity } from "@/lib/log-client-activity";
import { useLocale } from "@/providers/locale-provider";
import { listQuarantinedPayloads, todayIsoDate, type QuarantinedPayload } from "@/lib/browser-entity-store";
import { formatDateTime } from "@/lib/format";

const EXIT_REPORT_KEY = "azzam-marine:demo-exit-report";

const RECORD_LABELS = [
  "salesInvoices",
  "salesReturns",
  "receiptsPayments",
  "importShipments",
  "purchaseOrders",
  "purchaseInvoices",
] as const;

function BackupInner() {
  const { locale } = useLocale();
  const quarantined = useSyncExternalStore(noopSubscribe, quarantineSnapshot, emptyQuarantine);
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingRaw, setPendingRaw] = useState<string | null>(null);
  const [pendingKeyCount, setPendingKeyCount] = useState(0);
  const workspace = useActiveWorkspace();
  const legacyPresent = useLegacyDemoRecordsPresent();
  const [enterOpen, setEnterOpen] = useState(false);
  const [exitPreview, setExitPreview] = useState<DemoExitReport | null>(null);
  const [legacyOpen, setLegacyOpen] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  // One-time report after leaving the demo workspace (page reloaded since).
  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(EXIT_REPORT_KEY);
      sessionStorage.removeItem(EXIT_REPORT_KEY);
    } catch {
      raw = null;
    }
    if (!raw) return;
    try {
      const report = JSON.parse(raw) as DemoExitReport;
      const text = ts(locale, "set.demo.exitDone").replace(
        "{keys}",
        String(report.discardedKeys),
      );
      queueMicrotask(() => setDemoNotice(text));
      logClientActivity({
        entityType: "demo_data",
        entityId: "exit",
        action: "delete",
        summaryEn: `Closed the demo workspace (${report.discardedKeys} demo storage entries discarded; real records unchanged)`,
        summaryAr: `إغلاق مساحة العرض (حُذف ${report.discardedKeys} من مدخلات العرض؛ السجلات الحقيقية دون تغيير)`,
      });
    } catch {
      /* ignore malformed report */
    }
  }, [locale]);

  function handleEnterDemo() {
    setEnterOpen(false);
    setDemoError(null);
    try {
      logClientActivity({
        entityType: "demo_data",
        entityId: "enter",
        action: "load",
        summaryEn: "Opened the demo workspace (real records untouched)",
        summaryAr: "فتح مساحة العرض (السجلات الحقيقية دون تغيير)",
      });
      enterDemoWorkspace();
    } catch {
      setDemoError(ts(locale, "set.demo.failed"));
      return;
    }
    window.location.reload();
  }

  function handleExitDemo() {
    setExitPreview(null);
    setDemoError(null);
    try {
      const report = exitDemoWorkspace();
      try {
        sessionStorage.setItem(EXIT_REPORT_KEY, JSON.stringify(report));
      } catch {
        /* report is optional */
      }
    } catch {
      setDemoError(ts(locale, "set.demo.failed"));
      return;
    }
    window.location.reload();
  }

  function handleLegacyCleanup() {
    setLegacyOpen(false);
    setDemoError(null);
    setDemoNotice(null);
    try {
      const r = cleanLegacyDemoRecords();
      setDemoNotice(
        ts(locale, "set.demo.legacyDone")
          .replace("{inv}", String(r.removed.invoices))
          .replace("{sh}", String(r.removed.shipments))
          .replace("{st}", String(r.removed.stockRows))
          .replace("{tr}", String(r.removed.treasuryAccounts))
          .replace("{pinv}", String(r.preserved.invoices))
          .replace("{psh}", String(r.preserved.shipments))
          .replace("{pst}", String(r.preserved.stockRows))
          .replace("{prp}", String(r.preserved.receiptsPayments))
          .replace("{pret}", String(r.preserved.salesReturns)),
      );
      logClientActivity({
        entityType: "demo_data",
        entityId: "legacy-cleanup",
        action: "delete",
        summaryEn: `Removed legacy demo records: ${r.removed.invoices} invoices, ${r.removed.shipments} shipments, ${r.removed.stockRows} stock rows, ${r.removed.treasuryAccounts} opening balances`,
        summaryAr: `حذف سجلات العرض القديمة: ${r.removed.invoices} فاتورة، ${r.removed.shipments} شحنة، ${r.removed.stockRows} صف مخزون، ${r.removed.treasuryAccounts} رصيد افتتاحي`,
      });
    } catch (err) {
      if (err instanceof DemoDataError) {
        const key =
          err.code === "linked-documents"
            ? "set.demo.linked"
            : err.code === "stock-consumed"
              ? "set.demo.stockConsumed"
              : err.code === "cash-consumed"
                ? "set.demo.cashConsumed"
                : "set.demo.failed";
        setDemoError(
          err.detail.length
            ? `${ts(locale, key)} ${err.detail.join(locale === "ar" ? "، " : ", ")}`
            : ts(locale, key),
        );
      } else {
        setDemoError(ts(locale, "set.demo.failed"));
      }
    }
  }

  function handleExport() {
    const payload = exportBrowserBackup();
    if (!payload) {
      toast.push(ts(locale, "set.backup.importFailed"), "error");
      return;
    }
    const csv = browserBackupToCsv(payload);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-browser-backup-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(ts(locale, "set.backup.exported"));
    logClientActivity({
      entityType: "browser_backup",
      entityId: "export",
      action: "export",
      summaryEn: "Exported browser localStorage backup Excel CSV",
      summaryAr: "تصدير نسخة احتياطية لـ localStorage كملف Excel (CSV)",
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
    logClientActivity({
      entityType: "browser_backup",
      entityId: "import",
      action: "import",
      summaryEn: "Restored browser localStorage from Excel/JSON backup",
      summaryAr: "استعادة localStorage من نسخة Excel/JSON احتياطية",
    });
    // In-memory stores still hold pre-restore data; reload every tab so the
    // next save cannot write the old state back over the restore (AM-09).
    signalAllTabsReload();
    window.location.reload();
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <h1 className="am-text-page-title">{ts(locale, "set.backup.title")}</h1>
      <PageSurface fill={false} className="flex flex-wrap items-center gap-2 p-4">
        <button
          type="button"
          disabled={workspace === "demo"}
          className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          onClick={handleExport}
        >
          <Download className="size-3.5" aria-hidden />
          {ts(locale, "set.backup.export")}
        </button>
        <button
          type="button"
          disabled={workspace === "demo"}
          className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="size-3.5" aria-hidden />
          {ts(locale, "set.backup.import")}
        </button>
        {workspace === "demo" ? (
          <span className="text-[12px] text-[var(--am-text-secondary)]">
            {ts(locale, "set.demo.backupDisabled")}
          </span>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv,application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFilePicked(f);
            e.target.value = "";
          }}
        />
      </PageSurface>
      {quarantined.length > 0 ? (
        <PageSurface
          fill={false}
          className="flex flex-col gap-2 border-[var(--am-state-warning)] p-4"
        >
          <div role="alert" className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--am-text-primary)]">
            <TriangleAlert className="size-4 text-[var(--am-state-warning)]" aria-hidden />
            {ts(locale, "set.quarantine.title")}
          </div>
          <p className="text-[12.5px] text-[var(--am-text-secondary)]">
            {ts(locale, "set.quarantine.body")}
          </p>
          <ul className="flex flex-col gap-1 text-[12px] text-[var(--am-text-primary)]">
            {quarantined.map((q) => (
              <li key={q.storageKey} className="flex flex-wrap gap-x-2">
                <span dir="ltr" className="font-mono">{q.key.replace(/^azzam-marine:/, "")}</span>
                <span className="text-[var(--am-text-secondary)]">{formatDateTime(q.at, locale)}</span>
              </li>
            ))}
          </ul>
          </div>
        </PageSurface>
      ) : null}

      <PageSurface fill={false} className="flex flex-col gap-2 p-4" data-demo-panel>
        <h2 className="am-text-section-title">{ts(locale, "set.demo.title")}</h2>
        <p className="text-[12.5px] text-[var(--am-text-secondary)]">
          {ts(locale, workspace === "demo" ? "set.demo.demoBody" : "set.demo.body")}
        </p>
        <div className="flex flex-wrap gap-2">
          {workspace === "demo" ? (
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold text-[var(--am-danger-600)]"
              onClick={() => setExitPreview(previewDemoExit())}
            >
              <LogOut className="size-3.5" aria-hidden />
              {ts(locale, "set.demo.exit")}
            </button>
          ) : (
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
              onClick={() => setEnterOpen(true)}
            >
              <FlaskConical className="size-3.5" aria-hidden />
              {ts(locale, "set.demo.enter")}
            </button>
          )}
        </div>
        {workspace === "real" && legacyPresent ? (
          <div className="mt-2 flex flex-col gap-2 border-t border-[var(--am-border-default)] pt-3" data-legacy-demo>
            <h3 className="am-text-card-title">{ts(locale, "set.demo.legacyTitle")}</h3>
            <p className="text-[12.5px] text-[var(--am-text-secondary)]">
              {ts(locale, "set.demo.legacyBody")}
            </p>
            <div>
              <button
                type="button"
                className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold text-[var(--am-danger-600)]"
                onClick={() => setLegacyOpen(true)}
              >
                <Trash2 className="size-3.5" aria-hidden />
                {ts(locale, "set.demo.legacyClean")}
              </button>
            </div>
          </div>
        ) : null}
        {demoNotice ? (
          <p role="status" className="text-[12.5px] font-semibold text-[var(--am-state-success)]">
            {demoNotice}
          </p>
        ) : null}
        {demoError ? (
          <p role="alert" className="text-[12.5px] font-semibold text-[var(--am-danger-600)]">
            {demoError}
          </p>
        ) : null}
      </PageSurface>

      <ModalDialog
        open={enterOpen}
        onClose={() => setEnterOpen(false)}
        title={ts(locale, "set.demo.enterConfirm")}
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {ts(locale, "set.demo.enterConfirmBody")}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
            onClick={() => setEnterOpen(false)}
          >
            {to(locale, "ops.cancel")}
          </button>
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-4 text-[12.5px] font-semibold text-white"
            onClick={handleEnterDemo}
          >
            {ts(locale, "set.demo.enter")}
          </button>
        </div>
      </ModalDialog>

      <ModalDialog
        open={exitPreview != null}
        onClose={() => setExitPreview(null)}
        title={ts(locale, "set.demo.exitConfirm")}
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {ts(locale, "set.demo.exitConfirmBody")}
        </p>
        {exitPreview ? (
          <table className="mt-3 w-full text-[12.5px]" data-exit-report>
            <thead>
              <tr className="text-[var(--am-text-secondary)]">
                <th className="py-1 text-start font-semibold" />
                <th className="py-1 text-end font-semibold">{ts(locale, "set.demo.willDiscard")}</th>
                <th className="py-1 text-end font-semibold">{ts(locale, "set.demo.willKeep")}</th>
              </tr>
            </thead>
            <tbody>
              {RECORD_LABELS.map((name) => (
                <tr key={name} className="border-t border-[var(--am-border-default)]">
                  <td className="py-1">{ts(locale, `set.demo.rec.${name}`)}</td>
                  <td className="py-1 text-end tabular-nums" dir="ltr">
                    {exitPreview.discardedRecords[name] ?? 0}
                  </td>
                  <td className="py-1 text-end tabular-nums" dir="ltr">
                    {exitPreview.preservedRealRecords[name] ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
            onClick={() => setExitPreview(null)}
          >
            {to(locale, "ops.cancel")}
          </button>
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-danger-600)] px-4 text-[12.5px] font-semibold text-white"
            onClick={handleExitDemo}
          >
            {ts(locale, "set.demo.exit")}
          </button>
        </div>
      </ModalDialog>

      <ModalDialog
        open={legacyOpen}
        onClose={() => setLegacyOpen(false)}
        title={ts(locale, "set.demo.legacyConfirm")}
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {ts(locale, "set.demo.legacyConfirmBody")}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
            onClick={() => setLegacyOpen(false)}
          >
            {to(locale, "ops.cancel")}
          </button>
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-danger-600)] px-4 text-[12.5px] font-semibold text-white"
            onClick={handleLegacyCleanup}
          >
            {ts(locale, "set.demo.legacyClean")}
          </button>
        </div>
      </ModalDialog>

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
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-4 text-[12.5px] font-semibold text-white"
            onClick={applyImport}
          >
            {ts(locale, "set.backup.import")}
          </button>
        </div>
      </ModalDialog>
    </PageFrame>
  );
}


const noopSubscribe = () => () => {};
const EMPTY_QUARANTINE: QuarantinedPayload[] = [];
const emptyQuarantine = () => EMPTY_QUARANTINE;
let quarantineCache: { sig: string; rows: QuarantinedPayload[] } = { sig: "", rows: EMPTY_QUARANTINE };
/** Stable snapshot of quarantined payloads (re-read on each render pass). */
function quarantineSnapshot(): QuarantinedPayload[] {
  const rows = listQuarantinedPayloads();
  const sig = rows.map((r) => r.storageKey).join("|");
  if (sig !== quarantineCache.sig) quarantineCache = { sig, rows };
  return quarantineCache.rows;
}

export function BackupRestoreWorkspace() {
  return (
    <ToastProvider>
      <BackupInner />
    </ToastProvider>
  );
}
