"use client";

"use no memo";

/**
 * Hardware barcode scanner input for the whole app (CR-HW-01).
 * - Keyboard-wedge scanners: a fast key burst + Enter outside any text field becomes a scan.
 *   (Inside a text field the field gets the characters as usual.)
 * - Serial scanners: reads the paired port and turns each line into a scan.
 * Scans go to the newest registered handler (open invoice / permit form); with none and
 * "scan anywhere" on, the item's page opens.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ScanBarcode } from "lucide-react";

import { thw } from "@/i18n/hardware";
import { readSerialText } from "@/lib/hardware/device-transport";
import { dispatchScan, pushScanHandler } from "@/lib/hardware/scan-bus";
import { createWedgeDetector, splitSerialCodes } from "@/lib/hardware/scan-detector";
import { listItems } from "@/lib/items-store";
import { findItemByScan } from "@/lib/pos-print";
import { itemDetailsHref } from "@/lib/record-routes";
import { getHardwareSettings, useHardwareSettings } from "@/lib/settings/hardware-settings-store";
import { useLocale } from "@/providers/locale-provider";

function isEditable(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable) return true;
  if (t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return true;
  if (t instanceof HTMLInputElement) return !["button", "checkbox", "radio", "submit", "reset", "range", "color", "file"].includes(t.type);
  return false;
}

function modalOpen(): boolean {
  return [...document.querySelectorAll('[aria-modal="true"]')].some((el) => el.getClientRects().length > 0 && !el.closest('[aria-hidden="true"]'));
}

export function BarcodeScannerBridge() {
  const router = useRouter();
  const { locale } = useLocale();
  const hw = useHardwareSettings();
  const [miss, setMiss] = useState<string | null>(null);

  // Keyboard wedge
  useEffect(() => {
    const det = createWedgeDetector();
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditable(e.target)) {
        det.reset();
        return;
      }
      const r = det.key(e.key, e.timeStamp || performance.now());
      if (r.kind === "scan" && dispatchScan(r.code)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // Fallback: open the item when nothing else takes the scan.
  useEffect(
    () =>
      pushScanHandler((code) => {
        if (!getHardwareSettings().scanAnywhere || modalOpen()) return false;
        const item = findItemByScan(code, listItems());
        if (!item) {
          setMiss(code);
          window.setTimeout(() => setMiss((m) => (m === code ? null : m)), 3500);
          return true;
        }
        router.push(itemDetailsHref(item.itemCode));
        return true;
      }),
    [router],
  );

  // Serial scanner
  const serialRef = hw.scannerTransport === "serial" ? hw.scannerDevice : null;
  const serialKey = serialRef ? `${serialRef.vendorId}:${serialRef.productId}:${hw.scannerBaud}` : "";
  useEffect(() => {
    const ref = getHardwareSettings().scannerDevice;
    if (!serialKey || !ref || ref.kind !== "serial") return;
    const ctl = new AbortController();
    let pending = "";
    readSerialText(
      ref,
      getHardwareSettings().scannerBaud ?? 9600,
      (chunk) => {
        const r = splitSerialCodes(pending, chunk);
        pending = r.rest;
        for (const c of r.codes) dispatchScan(c);
      },
      ctl.signal,
    ).catch(() => undefined);
    return () => ctl.abort();
  }, [serialKey]);

  if (!miss) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-20 z-[90] mx-auto flex w-fit max-w-[90vw] items-center gap-2 rounded-full bg-[var(--am-navy-900)] px-4 py-2 text-[12.5px] font-semibold text-white shadow-[var(--am-shadow-lg)] md:bottom-6"
    >
      <ScanBarcode className="size-4 shrink-0" aria-hidden />
      <span>{thw(locale, "hw.scanNotFound")}</span>
      <span className="font-mono" dir="ltr">
        {miss}
      </span>
    </div>
  );
}
