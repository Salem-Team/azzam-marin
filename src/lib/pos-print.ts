/**
 * Fast sales & printing (Annex 03 Module 09 · TA3-POS-01…05).
 *
 * Pure builders for an 80 mm thermal receipt and barcode labels, a scan
 * matcher for barcode-first line entry, and a browser print helper. Printing
 * goes through the browser print dialog only — device drivers, ESC/POS and
 * cash drawers stay under `CR-HW-01`.
 */

import { buildCode128Svg } from "@/lib/barcode-code128";
import { getBrowserLocalStorage } from "@/lib/browser-entity-store";

export const POS_LAST_RECEIPT_KEY = "azzam-marine:pos-last-receipt:v1";

function esc(v: string | number | null | undefined): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* ─────────────────────────── Scan matching (TA3-POS-01) ─────────────────────────── */

export interface ScannableItem {
  id: string;
  itemCode: string;
  barcode: string | null;
  partNumber?: string | null;
  status?: string;
}

/** Exact match on barcode, then item code, then part number (case-insensitive, trimmed). */
export function findItemByScan<T extends ScannableItem>(code: string, items: readonly T[]): T | undefined {
  const q = code.trim().toLowerCase();
  if (!q) return undefined;
  const active = items.filter((i) => i.status == null || i.status === "active");
  const eq = (v: string | null | undefined) => (v ?? "").trim().toLowerCase() === q;
  return active.find((i) => eq(i.barcode)) ?? active.find((i) => eq(i.itemCode)) ?? active.find((i) => eq(i.partNumber));
}

export interface ScanLine {
  itemId: string;
  quantity: string;
  unitPrice: string;
  discount: string;
}

/**
 * Add a scanned item: a repeat scan adds 1 to its line; otherwise it fills the
 * first empty line or appends a new line with qty 1.
 */
export function applyScanToLines<L extends ScanLine>(lines: readonly L[], itemId: string, unitPrice: string | null, blank: L): { lines: L[]; index: number; incremented: boolean } {
  const existing = lines.findIndex((l) => l.itemId === itemId);
  if (existing >= 0) {
    const next = lines.map((l, i) => (i === existing ? { ...l, quantity: String((Number(l.quantity) || 0) + 1) } : l));
    return { lines: next, index: existing, incremented: true };
  }
  const line = { ...blank, itemId, quantity: "1", unitPrice: unitPrice ?? blank.unitPrice } as L;
  const empty = lines.findIndex((l) => !l.itemId);
  if (empty >= 0) {
    return { lines: lines.map((l, i) => (i === empty ? line : l)), index: empty, incremented: false };
  }
  return { lines: [...lines, line], index: lines.length, incremented: false };
}

/* ─────────────────────────── 80 mm receipt (TA3-POS-03) ─────────────────────────── */

export interface ReceiptModel {
  locale: "en" | "ar";
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  taxId: string;
  title: string;
  number: string;
  date: string;
  customer: string;
  salesperson: string | null;
  payment: string;
  currency: "USD" | "EGP" | "EUR" | "GBP" | "TRY";
  /** Foreign-priced invoice: booked value line (DEC-TA3-D03). */
  booked?: { label: string; value: string } | null;
  lines: { description: string; code: string; qty: number; unitPrice: string; total: string }[];
  gross: string;
  discount: string | null;
  total: string;
  /** Credit sale with a paid-now part (DEC-TA3-D02). */
  paid?: { paid: string; remaining: string } | null;
  printedBy: string;
  printedAt: string;
  footer: string;
  labels: {
    number: string;
    date: string;
    customer: string;
    salesperson: string;
    payment: string;
    item: string;
    qty: string;
    total: string;
    gross: string;
    discount: string;
    net: string;
    paid?: string;
    remaining?: string;
    printedBy: string;
  };
}

export function buildReceiptHtml(m: ReceiptModel): string {
  const dir = m.locale === "ar" ? "rtl" : "ltr";
  const row = (k: string, v: string) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`;
  const lines = m.lines
    .map(
      (l) => `<tr><td class="d" colspan="3">${esc(l.description)} <span class="c">${esc(l.code)}</span></td></tr>
<tr class="n"><td dir="ltr">${esc(l.qty)} × ${esc(l.unitPrice)}</td><td></td><td class="r" dir="ltr">${esc(l.total)}</td></tr>`,
    )
    .join("");
  return `<!DOCTYPE html><html lang="${m.locale}" dir="${dir}"><head><meta charset="utf-8"><title>${esc(m.number)}</title>
<style>
@page{size:80mm auto;margin:3mm}
*{box-sizing:border-box}
body{margin:0;width:74mm;font-family:"Cairo","Segoe UI",Tahoma,Arial,sans-serif;font-size:11px;color:#000;line-height:1.35}
h1{font-size:14px;margin:0;text-align:center}
.sub{text-align:center;font-size:10px}
.t{text-align:center;font-weight:700;font-size:12px;margin:6px 0 4px;border-top:1px dashed #000;border-bottom:1px dashed #000;padding:3px 0}
.kv{display:flex;justify-content:space-between;gap:6px}
table{width:100%;border-collapse:collapse;margin-top:4px}
th{font-size:10px;text-align:start;border-bottom:1px solid #000}
th.r,td.r{text-align:end}
td{padding:1px 0;vertical-align:top}
td.d{padding-top:3px;font-weight:600}
.c{font-weight:400;font-size:9.5px}
.tot{border-top:1px dashed #000;margin-top:4px;padding-top:3px}
.grand{font-size:14px;font-weight:800}
.bc{text-align:center;margin-top:6px}
.bc svg{max-width:100%;height:40px}
.f{text-align:center;font-size:9.5px;margin-top:6px}
</style></head><body>
${m.companyName ? `<h1>${esc(m.companyName)}</h1>` : ""}
${m.companyAddress ? `<div class="sub">${esc(m.companyAddress)}</div>` : ""}
${m.companyPhone ? `<div class="sub" dir="ltr">${esc(m.companyPhone)}</div>` : ""}
${m.taxId ? `<div class="sub">${esc(m.taxId)}</div>` : ""}
<div class="t">${esc(m.title)}</div>
${row(m.labels.number, m.number)}
${row(m.labels.date, m.date)}
${row(m.labels.customer, m.customer)}
${m.salesperson ? row(m.labels.salesperson, m.salesperson) : ""}
${row(m.labels.payment, m.payment)}
<table><thead><tr><th>${esc(m.labels.item)}</th><th></th><th class="r">${esc(m.labels.total)}</th></tr></thead><tbody>${lines}</tbody></table>
<div class="tot">
${m.discount ? row(m.labels.gross, m.gross) + row(m.labels.discount, m.discount) : ""}
<div class="kv grand"><span>${esc(m.labels.net)}</span><span dir="ltr">${esc(m.total)}</span></div>
${m.paid ? row(m.labels.paid ?? "", m.paid.paid) + row(m.labels.remaining ?? "", m.paid.remaining) : ""}
${m.booked ? row(m.booked.label, m.booked.value) : ""}
</div>
<div class="bc" dir="ltr">${buildCode128Svg(m.number, { height: 36, moduleWidth: 1.2 })}</div>
<div class="f">${esc(m.labels.printedBy)}: ${esc(m.printedBy)} · <span dir="ltr">${esc(m.printedAt)}</span></div>
${m.footer ? `<div class="f">${esc(m.footer)}</div>` : ""}
</body></html>`;
}

/* ─────────────────────────── Barcode labels (TA3-POS-04) ─────────────────────────── */

export type LabelSize = "50x25" | "38x25" | "a4-3x8";

export interface BarcodeLabel {
  code: string;
  name: string;
  price: string | null;
}

export const LABEL_SIZES: Record<LabelSize, { w: number; h: number; sheet: boolean }> = {
  "50x25": { w: 50, h: 25, sheet: false },
  "38x25": { w: 38, h: 25, sheet: false },
  "a4-3x8": { w: 70, h: 37, sheet: true },
};

export function buildBarcodeLabelsHtml(label: BarcodeLabel, copies: number, size: LabelSize, locale: "en" | "ar"): string {
  const s = LABEL_SIZES[size];
  const n = Math.max(1, Math.min(500, Math.floor(copies) || 1));
  const one = `<div class="l"><div class="nm">${esc(label.name)}</div><div class="bc" dir="ltr">${buildCode128Svg(label.code, { height: 28, moduleWidth: 1 })}</div>${label.price ? `<div class="pr" dir="ltr">${esc(label.price)}</div>` : ""}</div>`;
  const page = s.sheet ? "@page{size:A4;margin:8mm 0}" : `@page{size:${s.w}mm ${s.h}mm;margin:0}`;
  return `<!DOCTYPE html><html lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc(label.code)}</title>
<style>
${page}
*{box-sizing:border-box}
body{margin:0;font-family:"Cairo","Segoe UI",Tahoma,Arial,sans-serif;color:#000}
.wrap{${s.sheet ? "display:grid;grid-template-columns:repeat(3,70mm);grid-auto-rows:37mm" : ""}}
.l{width:${s.w}mm;height:${s.h}mm;padding:1.5mm;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;${s.sheet ? "" : "page-break-after:always;"}}
.nm{flex:none;font-size:8px;line-height:1.25;font-weight:700;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bc{flex:1 1 auto;min-height:0;display:flex;align-items:center;max-width:100%}
.bc svg{max-width:100%;max-height:100%;height:${s.h - 11}mm}
.pr{flex:none;font-size:9px;line-height:1.25;font-weight:800}
</style></head><body><div class="wrap">${Array.from({ length: n }, () => one).join("")}</div></body></html>`;
}

/* ─────────────────────────── Browser print ─────────────────────────── */

/** Print HTML through a hidden iframe — keeps the call inside the click gesture. */
export function printHtml(html: string): boolean {
  if (typeof document === "undefined") return false;
  try {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;";
    document.body.appendChild(iframe);
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument ?? win?.document;
    if (!win || !doc) {
      iframe.remove();
      return false;
    }
    doc.open();
    doc.write(html);
    doc.close();
    window.setTimeout(() => {
      try {
        win.focus();
        win.print();
      } finally {
        window.setTimeout(() => iframe.remove(), 1500);
      }
    }, 120);
    return true;
  } catch {
    return false;
  }
}

/** Remember the last printed receipt (invoice id) for "reprint last receipt". */
export function rememberLastReceipt(invoiceId: string): void {
  try {
    getBrowserLocalStorage()?.setItem(POS_LAST_RECEIPT_KEY, invoiceId);
  } catch {
    /* ignore */
  }
}
export function lastReceiptInvoiceId(): string | null {
  try {
    return getBrowserLocalStorage()?.getItem(POS_LAST_RECEIPT_KEY) ?? null;
  } catch {
    return null;
  }
}
