"use client";

"use no memo";

import { useMemo, useRef, useState } from "react";
import {
  Barcode,
  Cable,
  Check,
  CircleCheck,
  CircleDashed,
  FlaskConical,
  Pencil,
  Printer,
  Receipt,
  ScanBarcode,
  Settings2,
  Tag,
  Unplug,
  Wrench,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DeviceStatus, PrinterSetupDialog, ScannerSetupDialog, testReceipt, useDeviceAvailable } from "@/components/settings/hardware-direct";
import { thw, type HardwareKey } from "@/i18n/hardware";
import { directReceiptConfigured, printReceiptDirect } from "@/lib/hardware/direct-print";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import {
  Field,
  inputClass,
  SettingsHistoryCard,
  SettingsPage,
  Switch,
} from "@/components/settings/settings-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tsx, type SettingsHubKey } from "@/i18n/settings-hub";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime } from "@/lib/format";
import { updateHardwareSettings, useHardwareSettings } from "@/lib/settings/hardware-settings-store";
import { settingsEvents } from "@/lib/settings/settings-hub";
import { useLocale } from "@/providers/locale-provider";
import type { HardwareIntegrationSettings } from "@/types/settings";

type DeviceId = "scanner" | "invoice" | "label";
type HardwareSettingsPatch = Pick<HardwareIntegrationSettings, "barcodeScannerModel" | "invoicePrinterName" | "labelPrinterHost" | "scaleComPort" | "cashDrawerEnabled" | "notes">;

const DEVICES: { id: DeviceId; icon: typeof Printer; field: keyof HardwareSettingsPatch; fieldLabel: SettingsHubKey; test: "scan" | "print" }[] = [
  { id: "scanner", icon: ScanBarcode, field: "barcodeScannerModel", fieldLabel: "sx.hw.model", test: "scan" },
  { id: "invoice", icon: Receipt, field: "invoicePrinterName", fieldLabel: "sx.hw.printerName", test: "print" },
  { id: "label", icon: Tag, field: "labelPrinterHost", fieldLabel: "sx.hw.host", test: "print" },
];

function patchOf(s: HardwareIntegrationSettings): HardwareSettingsPatch {
  return {
    barcodeScannerModel: s.barcodeScannerModel,
    invoicePrinterName: s.invoicePrinterName ?? "",
    labelPrinterHost: s.labelPrinterHost,
    scaleComPort: s.scaleComPort,
    cashDrawerEnabled: s.cashDrawerEnabled,
    notes: s.notes,
  };
}

function HardwareInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const settings = useHardwareSettings();
  const activity = useClientActivity();
  const [tested, setTested] = useState<Set<DeviceId>>(new Set());
  const [configuring, setConfiguring] = useState<DeviceId | "extras" | null>(null);
  const [testing, setTesting] = useState<DeviceId | null>(null);
  const history = useMemo(() => settingsEvents(activity, ["hardware_settings"], 6), [activity]);

  const printerDirect = settings.receiptTransport !== "browser" && settings.receiptDevice?.kind === settings.receiptTransport ? settings.receiptDevice : null;
  const scannerSerial = settings.scannerTransport === "serial" && settings.scannerDevice?.kind === "serial" ? settings.scannerDevice : null;
  const printerUp = useDeviceAvailable(printerDirect);
  const scannerUp = useDeviceAvailable(scannerSerial);
  const connected = (printerUp ? 1 : 0) + (scannerUp ? 1 : 0);
  const cardValue = (d: (typeof DEVICES)[number]): string => {
    if (d.id === "invoice" && printerDirect) return `${thw(locale, `hw.mode.${settings.receiptTransport}` as HardwareKey)} · ${settings.receiptPaper} mm`;
    if (d.id === "scanner" && settings.scannerTransport === "serial") return thw(locale, "hw.mode.serial");
    return String(settings[d.field] ?? "").trim();
  };
  const configured = DEVICES.filter((d) => cardValue(d)).length;

  function markTested(id: DeviceId) {
    setTested((t) => new Set(t).add(id));
  }

  function save(patch: Partial<HardwareSettingsPatch>) {
    updateHardwareSettings({ ...patchOf(settings), ...patch });
    toast.push(tsx(locale, "sx.saved"));
    setConfiguring(null);
  }

  return (
    <SettingsPage
      icon={Printer}
      title={tsx(locale, "sx.hw.title")}
      subtitle={tsx(locale, "sx.hw.tagline")}
      kpiCount={4}
      kpis={
        <>
          <KpiTile icon={Cable} tone="blue" label={tsx(locale, "sx.hw.kpi.devices")} value={formatCount(DEVICES.length, locale)} footer={tsx(locale, "sx.hw.kpi.devicesFoot")} />
          <KpiTile icon={Settings2} tone="green" label={tsx(locale, "sx.hw.kpi.configured")} value={`${configured}/${DEVICES.length}`} footer={tsx(locale, "sx.hw.kpi.configuredFoot")} />
          <KpiTile icon={FlaskConical} tone="purple" label={tsx(locale, "sx.hw.kpi.tested")} value={`${tested.size}/${DEVICES.length}`} footer={tsx(locale, "sx.hw.kpi.testedFoot")} />
          <KpiTile icon={Unplug} tone="orange" valueTone="neutral" label={tsx(locale, "sx.hw.kpi.connected")} value={formatCount(connected, locale)} footer={tsx(locale, "sx.hw.kpi.connectedFoot")} />
        </>
      }
      honesty={tsx(locale, "sx.hw.honesty")}
    >
      <div className="am-ptr-mid-grid">
        {DEVICES.map((d) => {
          const value = cardValue(d);
          const directDevice = d.id === "invoice" ? printerDirect : d.id === "scanner" ? scannerSerial : null;
          const state = tested.has(d.id) ? "tested" : value ? "set" : "notSet";
          const Icon = d.icon;
          return (
            <DashboardCard
              key={d.id}
              title={tsx(locale, `sx.hw.dev.${d.id}` as SettingsHubKey)}
              icon={<Icon className="size-3.5" aria-hidden />}
              headerTone="tab"
              className="min-h-0"
              bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3.5"
            >
              <div className="flex items-start gap-3">
                <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-[14px] bg-[linear-gradient(135deg,var(--am-navy-900),var(--am-blue-700))] text-white shadow-[var(--am-shadow-sm)]">
                  <Icon className="size-7" aria-hidden />
                </span>
                <div className="min-w-0">
                  <DeviceState state={state} />
                  <p className="mt-1 text-[11.5px] leading-snug text-[var(--am-text-secondary)]">{tsx(locale, `sx.hw.dev.${d.id}.desc` as SettingsHubKey)}</p>
                </div>
              </div>
              <dl className="rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2">
                <dt className="text-[11px] font-semibold text-[var(--am-text-muted)]">{tsx(locale, d.fieldLabel)}</dt>
                <dd className={cn("mt-0.5 truncate text-[13px] font-bold", value ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]")} dir={value && !directDevice ? "ltr" : undefined}>
                  {value || tsx(locale, "sx.hw.notSet")}
                </dd>
                {directDevice ? (
                  <dd className="mt-1 text-[12px] font-semibold text-[var(--am-text-primary)]">
                    <DeviceStatus device={directDevice} />
                  </dd>
                ) : null}
              </dl>
              <div className="mt-auto flex gap-2">
                <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring flex-1" onClick={() => setConfiguring(d.id)}>
                  <Pencil className="size-3.5" aria-hidden />
                  {tsx(locale, "sx.hw.configure")}
                </button>
                <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring flex-1" onClick={() => setTesting(d.id)}>
                  <FlaskConical className="size-3.5" aria-hidden />
                  {tsx(locale, "sx.hw.test")}
                </button>
              </div>
            </DashboardCard>
          );
        })}
      </div>

      <div className="am-ptr-bottom-grid">
        <div>
          <DashboardCard
            title={tsx(locale, "sx.hw.extras")}
            icon={<Wrench className="size-[18px]" aria-hidden />}
            headerTone="plain"
            className="h-full"
            bodyClassName="grid gap-3 p-3.5 sm:grid-cols-3"
            action={
              <button type="button" className="am-focus-ring rounded text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline" onClick={() => setConfiguring("extras")}>
                {tsx(locale, "sx.edit")}
              </button>
            }
          >
            <ExtraTile label={tsx(locale, "sx.hw.scale")} value={settings.scaleComPort} ltr />
            <ExtraTile label={tsx(locale, "sx.hw.drawer")} value={tsx(locale, settings.cashDrawerEnabled ? "sx.hw.drawerOn" : "sx.hw.drawerOff")} />
            <ExtraTile label={tsx(locale, "sx.lastUpdated")} value={formatDateTime(settings.updatedAt, locale)} />
            <div className="sm:col-span-3">
              <p className="text-[11px] font-semibold text-[var(--am-text-muted)]">{tsx(locale, "sx.hw.notes")}</p>
              <p className="mt-0.5 whitespace-pre-line text-[12.5px] text-[var(--am-text-primary)]" dir="auto">
                {settings.notes || "—"}
              </p>
            </div>
          </DashboardCard>
        </div>
        <div>
          <SettingsHistoryCard events={history} entityType="hardware_settings" />
        </div>
      </div>

      {configuring === "invoice" ? <PrinterSetupDialog onClose={() => setConfiguring(null)} /> : null}
      {configuring === "scanner" ? <ScannerSetupDialog onClose={() => setConfiguring(null)} /> : null}
      {configuring && configuring !== "invoice" && configuring !== "scanner" ? (
        <ConfigureDialog device={configuring} settings={patchOf(settings)} onClose={() => setConfiguring(null)} onSave={save} />
      ) : null}
      {testing ? (
        <TestDialog
          device={testing}
          onClose={() => setTesting(null)}
          onPassed={() => {
            markTested(testing);
          }}
        />
      ) : null}
    </SettingsPage>
  );
}

function DeviceState({ state }: { state: "notSet" | "set" | "tested" }) {
  const { locale } = useLocale();
  const Icon = state === "tested" ? CircleCheck : state === "set" ? Check : CircleDashed;
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11px] font-bold",
        state === "tested" && "bg-[color-mix(in_srgb,var(--am-success-600)_10%,var(--am-surface-raised))] text-[var(--am-success-600)]",
        state === "set" && "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
        state === "notSet" && "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {tsx(locale, `sx.hw.status.${state}` as SettingsHubKey)}
    </span>
  );
}

function ExtraTile({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2">
      <p className="text-[11px] font-semibold text-[var(--am-text-muted)]">{label}</p>
      <p className="mt-0.5 truncate text-[13px] font-bold text-[var(--am-text-primary)]" dir={ltr && value ? "ltr" : undefined}>
        {value || "—"}
      </p>
    </div>
  );
}

function ConfigureDialog({
  device,
  settings,
  onClose,
  onSave,
}: {
  device: DeviceId | "extras";
  settings: HardwareSettingsPatch;
  onClose: () => void;
  onSave: (patch: Partial<HardwareSettingsPatch>) => void;
}) {
  const { locale } = useLocale();
  const [draft, setDraft] = useState<HardwareSettingsPatch>(settings);
  const def = device === "extras" ? null : DEVICES.find((d) => d.id === device)!;
  const Icon = def?.icon ?? Wrench;
  const tooLong = (v: string, max: number) => (v.trim().length > max ? tsx(locale, "sx.err.tooLong") : null);
  const errors = def
    ? { main: tooLong(String(draft[def.field]), 120) }
    : { scale: tooLong(draft.scaleComPort, 40), notes: tooLong(draft.notes, 1000) };
  const invalid = Object.values(errors).some(Boolean);

  function save() {
    if (invalid) return;
    onSave(def ? { [def.field]: String(draft[def.field]).trim() } : { scaleComPort: draft.scaleComPort.trim(), cashDrawerEnabled: draft.cashDrawerEnabled, notes: draft.notes.trim() });
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="lg"
      variant="brand"
      icon={<Icon className="size-5" aria-hidden />}
      title={tsx(locale, "sx.hw.configTitle")}
      subtitle={def ? tsx(locale, `sx.hw.dev.${def.id}` as SettingsHubKey) : tsx(locale, "sx.hw.extras")}
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={
        <div className="flex w-full justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tsx(locale, "sx.cancel")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={save} disabled={invalid}>
            <Check className="size-4" aria-hidden />
            {tsx(locale, "sx.save")}
          </button>
        </div>
      }
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 shadow-[var(--am-shadow-sm)]"
      >
        {def ? (
          <>
            <p className="text-[12px] text-[var(--am-text-secondary)]">{tsx(locale, `sx.hw.dev.${def.id}.desc` as SettingsHubKey)}</p>
            <Field id="hw-main" label={tsx(locale, def.fieldLabel)} error={errors.main}>
              <input
                id="hw-main"
                dir="ltr"
                autoFocus
                value={String(draft[def.field])}
                onChange={(e) => setDraft((d) => ({ ...d, [def.field]: e.target.value }))}
                className={inputClass(errors.main)}
              />
            </Field>
          </>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="hw-scale" label={tsx(locale, "sx.hw.scale")} error={errors.scale}>
                <input id="hw-scale" dir="ltr" autoFocus placeholder="COM3" value={draft.scaleComPort} onChange={(e) => setDraft((d) => ({ ...d, scaleComPort: e.target.value }))} className={inputClass(errors.scale)} />
              </Field>
              <div className="flex flex-col gap-1">
                <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tsx(locale, "sx.hw.drawer")}</span>
                <span className="flex h-9 items-center gap-2">
                  <Switch checked={draft.cashDrawerEnabled} onChange={(v) => setDraft((d) => ({ ...d, cashDrawerEnabled: v }))} label={tsx(locale, "sx.hw.drawer")} />
                  <span className="text-[12.5px] font-semibold text-[var(--am-text-primary)]">{tsx(locale, draft.cashDrawerEnabled ? "sx.hw.drawerOn" : "sx.hw.drawerOff")}</span>
                </span>
              </div>
            </div>
            <Field id="hw-notes" label={tsx(locale, "sx.hw.notes")} error={errors.notes}>
              <textarea id="hw-notes" rows={4} dir="auto" value={draft.notes} onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))} className={cn(inputClass(errors.notes), "h-auto resize-y py-2")} />
            </Field>
          </>
        )}
      </form>
    </ModalDialog>
  );
}

/** A keyboard-wedge scanner types ~ every 5–30 ms; people type far slower. */
const SCANNER_MS_PER_CHAR = 35;

function TestDialog({ device, onClose, onPassed }: { device: DeviceId; onClose: () => void; onPassed: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const def = DEVICES.find((d) => d.id === device)!;
  const [value, setValue] = useState("");
  const [result, setResult] = useState<{ code: string; ms: number } | null>(null);
  const startRef = useRef<number | null>(null);

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (startRef.current === null && e.key.length === 1) startRef.current = performance.now();
    if (e.key === "Enter") {
      e.preventDefault();
      const code = value.trim();
      if (!code) return;
      const ms = Math.round(performance.now() - (startRef.current ?? performance.now()));
      setResult({ code, ms });
      setValue("");
      startRef.current = null;
      if (ms / Math.max(1, code.length) <= SCANNER_MS_PER_CHAR) onPassed();
    }
  }

  async function printTest() {
    if (device === "invoice" && directReceiptConfigured()) {
      const r = await printReceiptDirect(testReceipt(locale));
      if (r.ok) onPassed();
      toast.push(r.ok ? thw(locale, "hw.testSent") : thw(locale, `hw.err.${r.reason}` as HardwareKey), r.ok ? "success" : "error");
      return;
    }
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;width:0;height:0;border:0;inset-inline-start:-9999px";
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    if (!doc) return;
    const title = tsx(locale, "sx.hw.testPage");
    const label = device === "label";
    const body = doc.body;
    doc.title = title;
    body.style.cssText = `font-family:system-ui,sans-serif;margin:${label ? "4mm" : "16mm"};direction:${locale === "ar" ? "rtl" : "ltr"}`;
    const h = doc.createElement("h1");
    h.textContent = title;
    h.style.cssText = `font-size:${label ? "12px" : "20px"};margin:0 0 8px`;
    const meta = doc.createElement("p");
    meta.textContent = `${tsx(locale, `sx.hw.dev.${device}` as SettingsHubKey)} · ${formatDateTime(new Date().toISOString(), locale)}`;
    meta.style.cssText = "font-size:11px;margin:0 0 12px";
    const ruler = doc.createElement("div");
    ruler.style.cssText = `border:2px solid #000;height:${label ? "18mm" : "40mm"};display:flex;align-items:center;justify-content:center;font:700 ${label ? "16px" : "28px"} monospace;letter-spacing:4px`;
    ruler.textContent = "|||| 0123456789 ||||";
    body.append(h, meta, ruler);
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    window.setTimeout(() => frame.remove(), 1000);
    onPassed();
    toast.push(tsx(locale, "sx.hw.printDone"));
  }

  const perChar = result ? result.ms / Math.max(1, result.code.length) : 0;
  const looksLikeScanner = result ? perChar <= SCANNER_MS_PER_CHAR : false;

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="lg"
      variant="brand"
      icon={def.test === "scan" ? <Barcode className="size-5" aria-hidden /> : <Printer className="size-5" aria-hidden />}
      title={tsx(locale, def.test === "scan" ? "sx.hw.scanTitle" : "sx.hw.printTitle")}
      subtitle={tsx(locale, `sx.hw.dev.${device}` as SettingsHubKey)}
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={
        <div className="flex w-full justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tsx(locale, "sx.close")}
          </button>
          {def.test === "print" ? (
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => void printTest()}>
              <Printer className="size-4" aria-hidden />
              {tsx(locale, "sx.hw.printOpen")}
            </button>
          ) : null}
        </div>
      }
    >
      <div className="flex flex-col gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 shadow-[var(--am-shadow-sm)]">
        <p className="text-[12.5px] text-[var(--am-text-secondary)]">{tsx(locale, def.test === "scan" ? "sx.hw.scanBody" : "sx.hw.printBody")}</p>
        {def.test === "scan" ? (
          <>
            <div className="relative">
              <ScanBarcode className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-[var(--am-blue-700)]" aria-hidden />
              <input
                autoFocus
                dir="ltr"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={tsx(locale, "sx.hw.scanPlaceholder")}
                aria-label={tsx(locale, "sx.hw.scanTitle")}
                className="am-focus-ring h-12 w-full rounded-[10px] border-2 border-dashed border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))] bg-[var(--am-surface-page)] ps-11 pe-3 font-mono text-[16px] font-bold text-[var(--am-text-primary)]"
              />
            </div>
            {result ? (
              <div
                role="status"
                className={cn(
                  "rounded-[10px] border px-3 py-2.5",
                  looksLikeScanner
                    ? "border-[color-mix(in_srgb,var(--am-success-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-success-600)_7%,var(--am-surface-raised))]"
                    : "border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_7%,var(--am-surface-raised))]",
                )}
              >
                <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--am-text-primary)]">
                  <CircleCheck className={cn("size-4", looksLikeScanner ? "text-[var(--am-success-600)]" : "text-[var(--am-warning-600)]")} aria-hidden />
                  {tsx(locale, "sx.hw.scanOk")}
                </p>
                <p className="mt-1 break-all font-mono text-[14px] font-bold" dir="ltr">
                  {result.code}
                </p>
                <p className="mt-1 text-[11.5px] text-[var(--am-text-secondary)]">
                  {formatCount(result.code.length, locale)} {tsx(locale, "sx.hw.scanChars")} · {tsx(locale, "sx.hw.scanSpeed")} <span dir="ltr">{result.ms} ms</span> ·{" "}
                  <span className="font-bold">{tsx(locale, looksLikeScanner ? "sx.hw.scanFast" : "sx.hw.scanSlow")}</span>
                </p>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </ModalDialog>
  );
}

export function HardwareHub() {
  return (
    <ToastProvider>
      <HardwareInner />
    </ToastProvider>
  );
}
