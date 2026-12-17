"use client";

"use no memo";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  CalendarClock,
  CalendarSync,
  Clock3,
  Database,
  DatabaseBackup,
  Download,
  FlaskConical,
  HardDrive,
  History,
  LogOut,
  ServerCog,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  Undo2,
  Upload,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { OfflineBackupCard } from "@/components/settings/offline-backup-card";
import { SettingsHistoryCard, SettingsPage } from "@/components/settings/settings-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ts } from "@/i18n/settings";
import { tsx } from "@/i18n/settings-hub";
import { listQuarantinedPayloads, todayIsoDate, type QuarantinedPayload } from "@/lib/browser-entity-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import {
  cleanLegacyDemoRecords,
  DemoDataError,
  enterDemoWorkspace,
  exitDemoWorkspace,
  previewDemoExit,
  useActiveWorkspace,
  useLegacyDemoRecordsPresent,
  type DemoExitReport,
} from "@/lib/demo-data";
import { formatCount, formatDateTime } from "@/lib/format";
import { logClientActivity } from "@/lib/log-client-activity";
import { isOfflineInstall } from "@/lib/offline-seed";
import {
  applyBrowserBackup,
  browserBackupToCsv,
  browserStorageStats,
  exportBrowserBackup,
  validateBrowserBackup,
  type BrowserStorageStat,
} from "@/lib/settings/browser-backup";
import { settingsEvents } from "@/lib/settings/settings-hub";
import { activityTimestampIso, currentActivityActor, type ActivityActorSnapshot } from "@/lib/activity-actor";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

const EXIT_REPORT_KEY = "azzam-marine:demo-exit-report";
/** sessionStorage: the restore is logged after the reload, never before it (F14). */
const RESTORE_REPORT_KEY = "azzam-marine:restore-report";

interface RestoreReport {
  keyCount: number;
  createdAt: string;
  actor: ActivityActorSnapshot;
}

const RECORD_LABELS = ["salesInvoices", "salesReturns", "receiptsPayments", "importShipments", "purchaseOrders", "purchaseInvoices"] as const;

function formatBytes(bytes: number, locale: Locale): string {
  if (bytes < 1024) return `${formatCount(bytes, locale)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function storeLabel(key: string): string {
  return key
    .replace(/^azzam-marine:/, "")
    .replace(/:v\d+$/, "")
    .replace(/[:_]/g, " · ");
}

function invalidBackupMessage(
  locale: Locale,
  result: { error: string; badKeys?: string[] },
): string {
  if (result.error !== "invalid-values" || !result.badKeys?.length) {
    return ts(locale, "set.backup.invalidFile");
  }
  return ts(locale, "set.backup.invalidValues")
    .replace("{n}", formatCount(result.badKeys.length, locale))
    .replace("{keys}", result.badKeys.map(storeLabel).join(locale === "ar" ? "، " : ", "));
}

function BackupInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const activity = useClientActivity();
  const quarantined = useSyncExternalStore(noopSubscribe, quarantineSnapshot, emptyQuarantine);
  const storage = useSyncExternalStore(noopSubscribe, storageSnapshot, emptyStorage);
  const fileRef = useRef<HTMLInputElement>(null);
  const workspace = useActiveWorkspace();
  const legacyPresent = useLegacyDemoRecordsPresent();
  const [restore, setRestore] = useState<{ raw: string; keyCount: number; fileName: string } | null>(null);
  const [enterOpen, setEnterOpen] = useState(false);
  const [exitPreview, setExitPreview] = useState<DemoExitReport | null>(null);
  const [legacyOpen, setLegacyOpen] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const demo = workspace === "demo";

  const backupEvents = useMemo(() => settingsEvents(activity, ["browser_backup", "demo_data"], 8), [activity]);
  const lastExport = useMemo(() => activity.find((e) => e.entityType === "browser_backup" && e.action === "export") ?? null, [activity]);
  const totalBytes = storage.stats.reduce((n, s) => n + s.bytes, 0);
  const knownPresent = storage.stats.filter((s) => s.known).length;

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
      const text = ts(locale, "set.demo.exitDone").replace("{keys}", String(report.discardedKeys));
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

  // One-time activity row for a restore (page reloaded since, so the log
  // written here is the restored one, not this page's pre-restore copy).
  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(RESTORE_REPORT_KEY);
      sessionStorage.removeItem(RESTORE_REPORT_KEY);
    } catch {
      raw = null;
    }
    if (!raw) return;
    try {
      const report = JSON.parse(raw) as RestoreReport;
      logClientActivity({
        entityType: "browser_backup",
        entityId: "import",
        action: "import",
        actor: report.actor,
        createdAt: report.createdAt,
        summaryEn: `Restored browser data from backup (${report.keyCount} data sets)`,
        summaryAr: `استعادة بيانات المتصفح من نسخة احتياطية (${report.keyCount} مجموعة بيانات)`,
      });
    } catch {
      /* ignore malformed report */
    }
  }, []);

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
        setDemoError(err.detail.length ? `${ts(locale, key)} ${err.detail.join(locale === "ar" ? "، " : ", ")}` : ts(locale, key));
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
      summaryEn: `Downloaded browser backup (${Object.keys(payload.keys).length} data sets)`,
      summaryAr: `تنزيل نسخة احتياطية من المتصفح (${Object.keys(payload.keys).length} مجموعة بيانات)`,
    });
  }

  function onFilePicked(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === "string" ? reader.result : "";
      const result = validateBrowserBackup(raw);
      if (!result.ok) {
        toast.push(invalidBackupMessage(locale, result), "error");
        return;
      }
      setRestore({ raw, keyCount: result.keyCount, fileName: file.name });
    };
    reader.readAsText(file);
  }

  function applyImport() {
    if (!restore) return;
    const result = validateBrowserBackup(restore.raw);
    if (!result.ok) {
      toast.push(invalidBackupMessage(locale, result), "error");
      setRestore(null);
      return;
    }
    const report: RestoreReport = {
      keyCount: result.keyCount,
      createdAt: activityTimestampIso(),
      actor: currentActivityActor(),
    };
    // On success applyBrowserBackup signals every tab and blocks this page's
    // storage until it reloads (F14 / AM-09); the restore is logged after.
    const ok = applyBrowserBackup(result.payload);
    setRestore(null);
    if (!ok) {
      toast.push(ts(locale, "set.backup.importFailed"), "error");
      return;
    }
    try {
      sessionStorage.setItem(RESTORE_REPORT_KEY, JSON.stringify(report));
    } catch {
      /* the activity row is optional; the restore itself is done */
    }
    window.location.reload();
  }

  const maxBytes = storage.stats[0]?.bytes ?? 1;

  return (
    <SettingsPage
      icon={DatabaseBackup}
      title={tsx(locale, "sx.bk.title")}
      subtitle={tsx(locale, "sx.bk.tagline")}
      actions={
        <>
          <button type="button" className={BANNER_GHOST_BUTTON_CLASS} disabled={demo} onClick={() => fileRef.current?.click()}>
            <Upload className="size-4" aria-hidden />
            {ts(locale, "set.backup.import")}
          </button>
          <button type="button" className={BANNER_BUTTON_CLASS} disabled={demo} onClick={handleExport}>
            <Download className="size-4" aria-hidden />
            {ts(locale, "set.backup.export")}
          </button>
        </>
      }
      kpiCount={5}
      kpis={
        <>
          <KpiTile icon={Database} tone="blue" label={tsx(locale, "sx.bk.kpi.entries")} value={formatCount(storage.stats.length, locale)} footer={`${knownPresent}/${storage.knownTotal} ${tsx(locale, "sx.bk.kpi.entriesFoot")}`} />
          <KpiTile icon={HardDrive} tone="purple" valueTone="neutral" label={tsx(locale, "sx.bk.kpi.size")} value={formatBytes(totalBytes, locale)} footer={tsx(locale, "sx.bk.kpi.sizeFoot")} />
          <KpiTile
            icon={CalendarClock}
            tone={lastExport ? "green" : "orange"}
            valueTone="neutral"
            label={tsx(locale, "sx.bk.kpi.last")}
            value={lastExport ? formatDateTime(lastExport.createdAt, locale) : tsx(locale, "sx.bk.kpi.lastNone")}
            footer={tsx(locale, "sx.bk.kpi.lastFoot")}
          />
          {isOfflineInstall() ? (
            <KpiTile icon={CalendarSync} tone="green" valueTone="neutral" label={tsx(locale, "sx.bk.kpi.auto")} value={locale === "ar" ? "يعمل" : "On"} footer={locale === "ar" ? "قاعدة البيانات · آخر 30 يوم" : "Database · last 30 days"} />
          ) : (
            <KpiTile icon={CalendarSync} tone="orange" valueTone="orange" label={tsx(locale, "sx.bk.kpi.auto")} value={tsx(locale, "sx.bk.kpi.autoValue")} footer={tsx(locale, "sx.bk.kpi.autoFoot")} />
          )}
          <KpiTile icon={ShieldAlert} tone="red" valueTone={quarantined.length ? "red" : "neutral"} label={tsx(locale, "sx.bk.kpi.quarantine")} value={formatCount(quarantined.length, locale)} footer={tsx(locale, "sx.bk.kpi.quarantineFoot")} />
        </>
      }
      honesty={tsx(locale, "sx.bk.honesty")}
    >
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

      {quarantined.length > 0 ? (
        <div role="alert" className="rounded-[12px] border border-[color-mix(in_srgb,var(--am-warning-600)_45%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_7%,var(--am-surface-raised))] p-3.5">
          <p className="flex items-center gap-2 text-[13px] font-bold text-[var(--am-text-primary)]">
            <TriangleAlert className="size-4 text-[var(--am-warning-600)]" aria-hidden />
            {ts(locale, "set.quarantine.title")}
          </p>
          <p className="mt-1 text-[12px] text-[var(--am-text-secondary)]">{ts(locale, "set.quarantine.body")}</p>
          <ul className="mt-2 flex flex-col gap-1 text-[12px]">
            {quarantined.map((q) => (
              <li key={q.storageKey} className="flex flex-wrap gap-x-2">
                <span dir="ltr" className="font-mono text-[var(--am-text-primary)]">
                  {q.key.replace(/^azzam-marine:/, "")}
                </span>
                <span className="tabular-nums text-[var(--am-text-secondary)]">{formatDateTime(q.at, locale)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="am-ptr-mid-grid">
        {/* Backup now */}
        <DashboardCard title={tsx(locale, "sx.bk.actions")} icon={<DatabaseBackup className="size-3.5" aria-hidden />} headerTone="tab" className="min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col gap-2.5 p-3">
          <ActionTile icon={Download} title={ts(locale, "set.backup.export")} body={tsx(locale, "sx.bk.exportBody")} onClick={handleExport} disabled={demo} primary />
          <ActionTile icon={Upload} title={ts(locale, "set.backup.import")} body={tsx(locale, "sx.bk.importBody")} onClick={() => fileRef.current?.click()} disabled={demo} />
          {demo ? <p className="text-[11.5px] font-semibold text-[var(--am-warning-600)]">{ts(locale, "set.demo.backupDisabled")}</p> : null}
        </DashboardCard>

        {/* Automatic backups (annex) */}
        {isOfflineInstall() ? <OfflineBackupCard /> : (
        <DashboardCard title={tsx(locale, "sx.bk.auto")} icon={<ServerCog className="size-3.5" aria-hidden />} headerTone="tab" className="min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col gap-2.5 p-3">
          <p className="text-[11.5px] leading-snug text-[var(--am-text-secondary)]">{tsx(locale, "sx.bk.autoBody")}</p>
          <ol className="flex flex-col gap-1.5">
            {([
              ["sx.bk.autoStep1", Clock3],
              ["sx.bk.autoStep2", HardDrive],
              ["sx.bk.autoStep3", Undo2],
              ["sx.bk.autoStep4", ShieldCheck],
            ] as const).map(([k, Icon]) => (
              <li key={k} className="flex items-center gap-2.5 rounded-[8px] border border-dashed border-[var(--am-border-default)] px-2.5 py-1.5">
                <Icon className="size-4 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-[var(--am-text-primary)]">{tsx(locale, k)}</span>
                <span className="shrink-0 rounded-full bg-[color-mix(in_srgb,var(--am-warning-600)_12%,var(--am-surface-raised))] px-2 py-0.5 text-[10.5px] font-bold text-[var(--am-warning-600)]">
                  {tsx(locale, "sx.bk.pending")}
                </span>
              </li>
            ))}
          </ol>
        </DashboardCard>
        )}

        {/* What is stored */}
        <DashboardCard
          title={tsx(locale, "sx.bk.stores")}
          icon={<Database className="size-3.5" aria-hidden />}
          headerTone="tab"
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3 lg:max-h-[300px]"
        >
          {storage.stats.length === 0 ? (
            <p className="flex flex-1 items-center justify-center text-[12px] text-[var(--am-text-muted)]">{tsx(locale, "sx.bk.storesEmpty")}</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {storage.stats.slice(0, 14).map((s: BrowserStorageStat) => (
                <li key={s.key}>
                  <div className="flex items-baseline justify-between gap-2 text-[11.5px]">
                    <span className="min-w-0 truncate font-mono text-[var(--am-text-primary)]" dir="ltr" title={s.key}>
                      {storeLabel(s.key)}
                    </span>
                    <span className="shrink-0 tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                      {formatBytes(s.bytes, locale)}
                    </span>
                  </div>
                  <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-[var(--am-border-default)]">
                    <div className="h-full rounded-full bg-[var(--am-blue-700)]" style={{ width: `${Math.max(2, (s.bytes / maxBytes) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DashboardCard>
      </div>

      <div className="am-set-pair-grid">
        <div>
          <DashboardCard title={ts(locale, "set.demo.title")} icon={<FlaskConical className="size-[18px]" aria-hidden />} headerTone="plain" className="h-full" bodyClassName="flex flex-col gap-3 p-3.5">
            <div data-demo-panel className="flex flex-col gap-3">
              <p className="text-[12.5px] text-[var(--am-text-secondary)]">{ts(locale, demo ? "set.demo.demoBody" : "set.demo.body")}</p>
              <div>
                {demo ? (
                  <button type="button" className="am-btn am-btn--secondary am-focus-ring text-[var(--am-danger-600)]" onClick={() => setExitPreview(previewDemoExit())}>
                    <LogOut className="size-4" aria-hidden />
                    {ts(locale, "set.demo.exit")}
                  </button>
                ) : (
                  <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setEnterOpen(true)}>
                    <FlaskConical className="size-4" aria-hidden />
                    {ts(locale, "set.demo.enter")}
                  </button>
                )}
              </div>
              {workspace === "real" && legacyPresent ? (
                <div className="flex flex-col gap-2 border-t border-[var(--am-border-default)] pt-3" data-legacy-demo>
                  <h3 className="text-[13px] font-bold text-[var(--am-text-primary)]">{ts(locale, "set.demo.legacyTitle")}</h3>
                  <p className="text-[12.5px] text-[var(--am-text-secondary)]">{ts(locale, "set.demo.legacyBody")}</p>
                  <div>
                    <button type="button" className="am-btn am-btn--secondary am-focus-ring text-[var(--am-danger-600)]" onClick={() => setLegacyOpen(true)}>
                      <Trash2 className="size-4" aria-hidden />
                      {ts(locale, "set.demo.legacyClean")}
                    </button>
                  </div>
                </div>
              ) : null}
              {demoNotice ? (
                <p role="status" className="text-[12.5px] font-semibold text-[var(--am-success-600)]">
                  {demoNotice}
                </p>
              ) : null}
              {demoError ? (
                <p role="alert" className="text-[12.5px] font-semibold text-[var(--am-danger-600)]">
                  {demoError}
                </p>
              ) : null}
            </div>
          </DashboardCard>
        </div>
        <div>
          <SettingsHistoryCard title={tsx(locale, "sx.bk.history")} events={backupEvents} entityType="browser_backup" emptyLabel={tsx(locale, "sx.bk.historyEmpty")} />
        </div>
      </div>

      <ConfirmDialog
        open={enterOpen}
        onClose={() => setEnterOpen(false)}
        icon={FlaskConical}
        title={ts(locale, "set.demo.enterConfirm")}
        confirmLabel={ts(locale, "set.demo.enter")}
        onConfirm={handleEnterDemo}
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">{ts(locale, "set.demo.enterConfirmBody")}</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={exitPreview != null}
        onClose={() => setExitPreview(null)}
        icon={LogOut}
        title={ts(locale, "set.demo.exitConfirm")}
        confirmLabel={ts(locale, "set.demo.exit")}
        danger
        onConfirm={handleExitDemo}
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">{ts(locale, "set.demo.exitConfirmBody")}</p>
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
      </ConfirmDialog>

      <ConfirmDialog
        open={legacyOpen}
        onClose={() => setLegacyOpen(false)}
        icon={Trash2}
        title={ts(locale, "set.demo.legacyConfirm")}
        confirmLabel={ts(locale, "set.demo.legacyClean")}
        danger
        onConfirm={handleLegacyCleanup}
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">{ts(locale, "set.demo.legacyConfirmBody")}</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={restore != null}
        onClose={() => setRestore(null)}
        icon={Upload}
        title={ts(locale, "set.backup.importConfirm")}
        confirmLabel={ts(locale, "set.backup.import")}
        danger
        onConfirm={applyImport}
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">{ts(locale, "set.backup.importConfirmBody")}</p>
        {restore ? (
          <dl className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
            <div className="rounded-[8px] bg-[var(--am-surface-raised)] px-2.5 py-1.5">
              <dt className="text-[var(--am-text-muted)]">
                <History className="me-1 inline size-3" aria-hidden />
                {tsx(locale, "sx.bk.kpi.entries")}
              </dt>
              <dd className="font-bold tabular-nums" dir="ltr">
                {restore.keyCount}
              </dd>
            </div>
            <div className="min-w-0 rounded-[8px] bg-[var(--am-surface-raised)] px-2.5 py-1.5">
              <dt className="text-[var(--am-text-muted)]">CSV</dt>
              <dd className="truncate font-mono font-bold" dir="ltr" title={restore.fileName}>
                {restore.fileName}
              </dd>
            </div>
          </dl>
        ) : null}
      </ConfirmDialog>
    </SettingsPage>
  );
}

function ActionTile({
  icon: Icon,
  title,
  body,
  onClick,
  disabled,
  primary,
}: {
  icon: typeof Download;
  title: string;
  body: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "am-focus-ring flex items-start gap-3 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        primary
          ? "border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))] hover:border-[var(--am-blue-700)]"
          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))]",
      )}
    >
      <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-[9px]", primary ? "bg-[var(--am-blue-700)] text-white" : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]")}>
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-bold text-[var(--am-text-primary)]">{title}</span>
        <span className="mt-0.5 block text-[11.5px] leading-snug text-[var(--am-text-secondary)]">{body}</span>
      </span>
    </button>
  );
}

function ConfirmDialog({
  open,
  onClose,
  icon: Icon,
  title,
  confirmLabel,
  danger,
  onConfirm,
  children,
}: {
  open: boolean;
  onClose: () => void;
  icon: typeof Download;
  title: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  children: React.ReactNode;
}) {
  const { locale } = useLocale();
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      size="md"
      variant="brand"
      icon={<Icon className="size-5" aria-hidden />}
      title={title}
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={
        <div className="flex w-full justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tsx(locale, "sx.cancel")}
          </button>
          <button
            type="button"
            className={cn("am-btn am-focus-ring", danger ? "am-btn--danger" : "am-btn--primary")}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      {children}
    </ModalDialog>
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

type StorageSnap = ReturnType<typeof browserStorageStats>;
const EMPTY_STORAGE: StorageSnap = { stats: [], knownTotal: 0 };
const emptyStorage = () => EMPTY_STORAGE;
let storageCache: { sig: string; snap: StorageSnap } = { sig: "", snap: EMPTY_STORAGE };
function storageSnapshot(): StorageSnap {
  const snap = browserStorageStats();
  const sig = `${snap.knownTotal}|${snap.stats.map((s) => `${s.key}:${s.bytes}`).join("|")}`;
  if (sig !== storageCache.sig) storageCache = { sig, snap };
  return storageCache.snap;
}

export function BackupHub() {
  return (
    <ToastProvider>
      <BackupInner />
    </ToastProvider>
  );
}
