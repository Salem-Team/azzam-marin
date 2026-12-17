"use client";

/** Direct receipt printing + cash drawer (CR-HW-01). */

import { buildDrawerKick, buildEscPosJob } from "@/lib/hardware/escpos";
import { deviceErrorKey, sendBytes } from "@/lib/hardware/device-transport";
import { renderReceiptRaster } from "@/lib/hardware/receipt-raster";
import type { ReceiptModel } from "@/lib/pos-print";
import { getHardwareSettings } from "@/lib/settings/hardware-settings-store";

/** True when receipts should go straight to a paired ESC/POS printer. */
export function directReceiptConfigured(): boolean {
  const s = getHardwareSettings();
  return s.receiptTransport !== "browser" && Boolean(s.receiptDevice) && s.receiptDevice?.kind === s.receiptTransport;
}

export type DirectPrintResult = { ok: true } | { ok: false; reason: ReturnType<typeof deviceErrorKey> };

export async function printReceiptDirect(m: ReceiptModel, opts: { drawer?: boolean } = {}): Promise<DirectPrintResult> {
  const s = getHardwareSettings();
  if (!s.receiptDevice) return { ok: false, reason: "notFound" };
  try {
    const raster = renderReceiptRaster(m, s.receiptPaper ?? 80);
    const bytes = buildEscPosJob({ raster, barcode: m.number, cut: s.receiptAutoCut !== false, drawer: Boolean(opts.drawer && s.cashDrawerEnabled) });
    await sendBytes(s.receiptDevice, bytes, s.receiptBaud ?? 9600);
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: deviceErrorKey(err) };
  }
}

export async function openCashDrawer(): Promise<DirectPrintResult> {
  const s = getHardwareSettings();
  if (!s.receiptDevice) return { ok: false, reason: "notFound" };
  try {
    await sendBytes(s.receiptDevice, buildDrawerKick(), s.receiptBaud ?? 9600);
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: deviceErrorKey(err) };
  }
}
