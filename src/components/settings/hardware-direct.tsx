"use client";

"use no memo";

/** CR-HW-01 — direct receipt printer + scanner setup (WebUSB / Web Serial). */

import { useEffect, useState } from "react";
import { Cable, Check, Printer, ScanBarcode, Usb, Wallet } from "lucide-react";

import { Segmented } from "@/components/finance/finance-hub-ui";
import { Field, inputClass, Switch } from "@/components/settings/settings-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { thw, type HardwareKey } from "@/i18n/hardware";
import { tsx } from "@/i18n/settings-hub";
import { cn } from "@/lib/cn";
import { deviceErrorKey, directSupport, isDeviceAvailable, pairDevice, type DeviceKind } from "@/lib/hardware/device-transport";
import { openCashDrawer, printReceiptDirect } from "@/lib/hardware/direct-print";
import { formatDateTime } from "@/lib/format";
import type { ReceiptModel } from "@/lib/pos-print";
import { getCompanySettings } from "@/lib/settings/company-settings-store";
import { SERIAL_BAUD_RATES, updateHardwareSettings, useHardwareSettings } from "@/lib/settings/hardware-settings-store";
import { useLocale } from "@/providers/locale-provider";
import type { HardwareDeviceRef } from "@/types/settings";
import type { Locale } from "@/types/i18n";

/** Live "is it plugged in and permitted" check for a paired device (no prompt). */
export function useDeviceAvailable(ref: HardwareDeviceRef | null | undefined): boolean | null {
  const [state, setState] = useState<{ key: string; ok: boolean } | null>(null);
  const key = ref ? `${ref.kind}:${ref.vendorId}:${ref.productId}` : "";
  useEffect(() => {
    if (!ref) return;
    let alive = true;
    const check = () => void isDeviceAvailable(ref).then((ok) => alive && setState({ key, ok }));
    check();
    const t = window.setInterval(check, 4000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!ref) return null;
  return state?.key === key ? state.ok : null;
}

export function DeviceStatus({ device }: { device: HardwareDeviceRef | null | undefined }) {
  const { locale } = useLocale();
  const ok = useDeviceAvailable(device);
  if (!device) return <span className="text-[var(--am-text-muted)]">{thw(locale, "hw.noDevice")}</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span
        className={cn(
          "size-2 shrink-0 rounded-full",
          ok === null ? "bg-[var(--am-text-muted)]" : ok ? "bg-[var(--am-success-600)]" : "bg-[var(--am-danger-600)]",
        )}
        aria-hidden
      />
      <span className="truncate" dir="ltr">
        {device.name}
      </span>
      <span className="shrink-0 text-[11px] font-semibold text-[var(--am-text-muted)]">
        · {ok === null ? "…" : thw(locale, ok ? "hw.connected" : "hw.disconnected")}
      </span>
    </span>
  );
}

export function testReceipt(locale: Locale): ReceiptModel {
  const ar = locale === "ar";
  const co = getCompanySettings();
  const now = formatDateTime(new Date().toISOString(), locale);
  return {
    locale: ar ? "ar" : "en",
    companyName: ar ? co.nameAr || co.nameEn : co.nameEn || co.nameAr,
    companyAddress: ar ? co.addressAr || co.addressEn : co.addressEn || co.addressAr,
    companyPhone: co.phone,
    taxId: co.taxId,
    title: tsx(locale, "sx.hw.testPage"),
    number: "TEST-0001",
    date: now,
    customer: ar ? "عميل تجريبي" : "Test customer",
    salesperson: null,
    payment: ar ? "نقدي" : "Cash",
    currency: "USD",
    lines: [
      { description: ar ? "زيت محرك بحري 15W-40" : "Marine engine oil 15W-40", code: "ITM-0001", qty: 2, unitPrice: "USD 17.50", total: "USD 35.00" },
      { description: ar ? "فلتر وقود" : "Fuel filter", code: "ITM-0002", qty: 1, unitPrice: "USD 9.00", total: "USD 9.00" },
    ],
    gross: "USD 44.00",
    discount: null,
    total: "USD 44.00",
    printedBy: "—",
    printedAt: now,
    footer: ar ? "شكرًا لتعاملكم معنا" : "Thank you",
    labels: {
      number: ar ? "رقم" : "No.",
      date: ar ? "التاريخ" : "Date",
      customer: ar ? "العميل" : "Customer",
      salesperson: ar ? "المندوب" : "Salesperson",
      payment: ar ? "الدفع" : "Payment",
      item: ar ? "الصنف" : "Item",
      qty: ar ? "الكمية" : "Qty",
      total: ar ? "الإجمالي" : "Total",
      gross: ar ? "الإجمالي قبل الخصم" : "Gross",
      discount: ar ? "الخصم" : "Discount",
      net: ar ? "الإجمالي" : "Total",
      printedBy: ar ? "طُبع بواسطة" : "Printed by",
    },
  };
}

function supportMessage(locale: Locale, kind: DeviceKind): string | null {
  const s = directSupport(kind);
  return s === "ok" ? null : thw(locale, `hw.err.${s}` as HardwareKey);
}

function PairRow({ kind, device, onPaired }: { kind: DeviceKind; device: HardwareDeviceRef | null; onPaired: (d: HardwareDeviceRef) => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const unsupported = supportMessage(locale, kind);
  const current = device?.kind === kind ? device : null;
  async function pair() {
    try {
      const d = await pairDevice(kind);
      onPaired(d);
      toast.push(thw(locale, "hw.paired"), "success");
    } catch (err) {
      // Closing the chooser is a NotFoundError — not worth a toast.
      if (err instanceof Error && err.name === "NotFoundError") return;
      toast.push(thw(locale, `hw.err.${deviceErrorKey(err)}` as HardwareKey), "error");
    }
  }
  return (
    <div className="flex flex-col gap-2 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2.5">
      <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{thw(locale, "hw.device")}</span>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] font-bold text-[var(--am-text-primary)]">
        <DeviceStatus device={current} />
        <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={() => void pair()} disabled={Boolean(unsupported)}>
          {kind === "usb" ? <Usb className="size-3.5" aria-hidden /> : <Cable className="size-3.5" aria-hidden />}
          {thw(locale, current ? "hw.repair" : "hw.pair")}
        </button>
      </div>
      {unsupported ? <p className="text-[11.5px] font-semibold text-[var(--am-danger-600)]">{unsupported}</p> : null}
    </div>
  );
}

export function PrinterSetupDialog({ onClose }: { onClose: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const hw = useHardwareSettings();
  const [mode, setMode] = useState(hw.receiptTransport ?? "browser");
  const [paper, setPaper] = useState<58 | 80>(hw.receiptPaper ?? 80);
  const [cut, setCut] = useState(hw.receiptAutoCut !== false);
  const [baud, setBaud] = useState(hw.receiptBaud ?? 9600);
  const [drawer, setDrawer] = useState(hw.cashDrawerEnabled);
  const [device, setDevice] = useState<HardwareDeviceRef | null>(hw.receiptDevice ?? null);
  const [busy, setBusy] = useState(false);
  const direct = mode !== "browser";
  const needsDevice = direct && device?.kind !== mode;

  function persist() {
    updateHardwareSettings({ receiptTransport: mode, receiptPaper: paper, receiptAutoCut: cut, receiptBaud: baud, receiptDevice: device, cashDrawerEnabled: drawer });
  }

  async function run(kind: "test" | "drawer") {
    persist();
    setBusy(true);
    const r = kind === "test" ? await printReceiptDirect(testReceipt(locale), { drawer: false }) : await openCashDrawer();
    setBusy(false);
    toast.push(r.ok ? thw(locale, kind === "test" ? "hw.testSent" : "hw.drawerSent") : thw(locale, `hw.err.${r.reason}` as HardwareKey), r.ok ? "success" : "error");
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="lg"
      variant="brand"
      icon={<Printer className="size-5" aria-hidden />}
      title={tsx(locale, "sx.hw.configTitle")}
      subtitle={tsx(locale, "sx.hw.dev.invoice")}
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={
        <div className="flex w-full flex-wrap justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {direct ? (
              <>
                <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => void run("test")} disabled={busy || needsDevice}>
                  <Printer className="size-4" aria-hidden />
                  {thw(locale, "hw.testDirect")}
                </button>
                {drawer ? (
                  <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => void run("drawer")} disabled={busy || needsDevice}>
                    <Wallet className="size-4" aria-hidden />
                    {thw(locale, "hw.openDrawer")}
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
          <div className="flex gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
              {tsx(locale, "sx.cancel")}
            </button>
            <button
              type="button"
              className="am-btn am-btn--primary am-focus-ring"
              disabled={needsDevice}
              onClick={() => {
                persist();
                toast.push(tsx(locale, "sx.saved"));
                onClose();
              }}
            >
              <Check className="size-4" aria-hidden />
              {tsx(locale, "sx.save")}
            </button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 shadow-[var(--am-shadow-sm)]">
        <div className="flex flex-col gap-1.5">
          <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{thw(locale, "hw.mode")}</span>
          <Segmented
            value={mode}
            onChange={setMode}
            ariaLabel={thw(locale, "hw.mode")}
            options={(["browser", "usb", "serial"] as const).map((id) => ({ id, label: thw(locale, `hw.mode.${id}` as HardwareKey) }))}
          />
          <p className="text-[11.5px] leading-snug text-[var(--am-text-secondary)]">{thw(locale, `hw.printerHint.${mode}` as HardwareKey)}</p>
        </div>
        {direct ? (
          <>
            <PairRow kind={mode} device={device} onPaired={setDevice} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{thw(locale, "hw.paper")}</span>
                <Segmented
                  value={String(paper) as "58" | "80"}
                  onChange={(v) => setPaper(v === "58" ? 58 : 80)}
                  ariaLabel={thw(locale, "hw.paper")}
                  options={[
                    { id: "80", label: "80 mm" },
                    { id: "58", label: "58 mm" },
                  ]}
                />
              </div>
              {mode === "serial" ? (
                <Field id="hw-baud" label={thw(locale, "hw.baud")}>
                  <select id="hw-baud" dir="ltr" value={baud} onChange={(e) => setBaud(Number(e.target.value))} className={inputClass()}>
                    {SERIAL_BAUD_RATES.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : (
                <div aria-hidden className="hidden sm:block" />
              )}
            </div>
            <label className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--am-text-primary)]">
              <Switch checked={cut} onChange={setCut} label={thw(locale, "hw.cut")} />
              {thw(locale, "hw.cut")}
            </label>
            <label className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--am-text-primary)]">
              <Switch checked={drawer} onChange={setDrawer} label={tsx(locale, "sx.hw.drawer")} />
              {tsx(locale, "sx.hw.drawer")}
            </label>
          </>
        ) : null}
      </div>
    </ModalDialog>
  );
}

export function ScannerSetupDialog({ onClose }: { onClose: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const hw = useHardwareSettings();
  const [mode, setMode] = useState(hw.scannerTransport ?? "keyboard");
  const [baud, setBaud] = useState(hw.scannerBaud ?? 9600);
  const [anywhere, setAnywhere] = useState(hw.scanAnywhere !== false);
  const [device, setDevice] = useState<HardwareDeviceRef | null>(hw.scannerDevice ?? null);
  const needsDevice = mode === "serial" && device?.kind !== "serial";
  return (
    <ModalDialog
      open
      onClose={onClose}
      size="lg"
      variant="brand"
      icon={<ScanBarcode className="size-5" aria-hidden />}
      title={tsx(locale, "sx.hw.configTitle")}
      subtitle={tsx(locale, "sx.hw.dev.scanner")}
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={
        <div className="flex w-full justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tsx(locale, "sx.cancel")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary am-focus-ring"
            disabled={needsDevice}
            onClick={() => {
              updateHardwareSettings({ scannerTransport: mode, scannerBaud: baud, scanAnywhere: anywhere, scannerDevice: device });
              toast.push(tsx(locale, "sx.saved"));
              onClose();
            }}
          >
            <Check className="size-4" aria-hidden />
            {tsx(locale, "sx.save")}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 shadow-[var(--am-shadow-sm)]">
        <div className="flex flex-col gap-1.5">
          <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{thw(locale, "hw.mode")}</span>
          <Segmented
            value={mode}
            onChange={setMode}
            ariaLabel={thw(locale, "hw.mode")}
            options={(["keyboard", "serial"] as const).map((id) => ({ id, label: thw(locale, `hw.mode.${id}` as HardwareKey) }))}
          />
          <p className="text-[11.5px] leading-snug text-[var(--am-text-secondary)]">{thw(locale, `hw.scannerHint.${mode}` as HardwareKey)}</p>
        </div>
        {mode === "serial" ? (
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
            <PairRow kind="serial" device={device} onPaired={setDevice} />
            <Field id="hw-sbaud" label={thw(locale, "hw.baud")}>
              <select id="hw-sbaud" dir="ltr" value={baud} onChange={(e) => setBaud(Number(e.target.value))} className={inputClass()}>
                {SERIAL_BAUD_RATES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}
        <label className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--am-text-primary)]">
          <Switch checked={anywhere} onChange={setAnywhere} label={thw(locale, "hw.scanAnywhere")} />
          {thw(locale, "hw.scanAnywhere")}
        </label>
      </div>
    </ModalDialog>
  );
}
