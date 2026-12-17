"use client";

/**
 * Draw a receipt on a canvas sized to the thermal paper (CR-HW-01). The browser shapes
 * Arabic and handles RTL; escpos.ts turns the pixels into GS v 0 raster commands.
 */

import { PAPER_DOTS, toMonoRaster, trimRaster, type MonoRaster, type PaperWidth } from "@/lib/hardware/escpos";
import type { ReceiptModel } from "@/lib/pos-print";

const FONT = 'system-ui, "Segoe UI", Tahoma, Arial, sans-serif';
const AR = /[؀-ۿ]/;

type Op =
  | { t: "text"; text: string; size: number; bold?: boolean; align: "start" | "center" | "end" }
  | { t: "row"; left: string; right: string; size: number; bold?: boolean }
  | { t: "rule"; dashed?: boolean }
  | { t: "gap"; h: number };

/** Receipt content as drawing ops, in reading order. */
export function receiptOps(m: ReceiptModel): Op[] {
  const L = m.labels;
  const ops: Op[] = m.companyName ? [{ t: "text", text: m.companyName, size: 30, bold: true, align: "center" }] : [];
  if (m.companyAddress) ops.push({ t: "text", text: m.companyAddress, size: 20, align: "center" });
  if (m.companyPhone) ops.push({ t: "text", text: m.companyPhone, size: 20, align: "center" });
  if (m.taxId) ops.push({ t: "text", text: m.taxId, size: 20, align: "center" });
  ops.push({ t: "gap", h: 6 }, { t: "text", text: m.title, size: 24, bold: true, align: "center" }, { t: "rule" });
  ops.push({ t: "row", left: L.number, right: m.number, size: 21 }, { t: "row", left: L.date, right: m.date, size: 21 });
  ops.push({ t: "row", left: L.customer, right: m.customer, size: 21 });
  if (m.salesperson) ops.push({ t: "row", left: L.salesperson, right: m.salesperson, size: 21 });
  ops.push({ t: "row", left: L.payment, right: m.payment, size: 21 }, { t: "rule" });
  for (const l of m.lines) {
    ops.push({ t: "text", text: `${l.description}  ${l.code}`, size: 21, bold: true, align: "start" });
    ops.push({ t: "row", left: `${l.qty} × ${l.unitPrice}`, right: l.total, size: 21 });
  }
  ops.push({ t: "rule" }, { t: "row", left: L.gross, right: m.gross, size: 21 });
  if (m.discount) ops.push({ t: "row", left: L.discount, right: m.discount, size: 21 });
  ops.push({ t: "row", left: L.net, right: m.total, size: 28, bold: true });
  if (m.paid) {
    ops.push({ t: "row", left: L.paid ?? "", right: m.paid.paid, size: 21 }, { t: "row", left: L.remaining ?? "", right: m.paid.remaining, size: 21 });
  }
  if (m.booked) ops.push({ t: "row", left: m.booked.label, right: m.booked.value, size: 19 });
  ops.push({ t: "rule", dashed: true }, { t: "text", text: `${L.printedBy}: ${m.printedBy} · ${m.printedAt}`, size: 18, align: "center" });
  if (m.footer) ops.push({ t: "text", text: m.footer, size: 20, align: "center" });
  return ops;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width <= max || !cur) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

function layout(ctx: CanvasRenderingContext2D, ops: Op[], width: number, rtl: boolean, draw: boolean): number {
  const pad = 6;
  const inner = width - pad * 2;
  let y = 4;
  const startX = rtl ? width - pad : pad;
  const endX = rtl ? pad : width - pad;
  const put = (text: string, x: number, align: "left" | "right" | "center", size: number, bold?: boolean) => {
    ctx.font = `${bold ? 700 : 500} ${size}px ${FONT}`;
    ctx.direction = AR.test(text) ? "rtl" : "ltr";
    ctx.textAlign = align;
    if (draw) ctx.fillText(text, x, y);
  };
  for (const op of ops) {
    if (op.t === "gap") {
      y += op.h;
    } else if (op.t === "rule") {
      if (draw) {
        ctx.fillStyle = "#000";
        if (op.dashed) for (let x = pad; x < width - pad; x += 10) ctx.fillRect(x, y + 6, 6, 2);
        else ctx.fillRect(pad, y + 6, inner, 2);
      }
      y += 14;
    } else if (op.t === "text") {
      ctx.font = `${op.bold ? 700 : 500} ${op.size}px ${FONT}`;
      for (const line of wrap(ctx, op.text, inner)) {
        const align = op.align === "center" ? "center" : (op.align === "start") === rtl ? "right" : "left";
        const x = op.align === "center" ? width / 2 : op.align === "start" ? startX : endX;
        put(line, x, align, op.size, op.bold);
        y += Math.round(op.size * 1.3);
      }
    } else {
      // label at the reading start, value at the reading end; long labels wrap above.
      ctx.font = `${op.bold ? 700 : 500} ${op.size}px ${FONT}`;
      const vw = ctx.measureText(op.right).width;
      const room = inner - vw - 12;
      const lines = wrap(ctx, op.left, Math.max(room, inner * 0.35));
      lines.forEach((line, i) => {
        put(line, startX, rtl ? "right" : "left", op.size, op.bold);
        if (i === lines.length - 1) put(op.right, endX, rtl ? "left" : "right", op.size, op.bold);
        y += Math.round(op.size * 1.3);
      });
    }
  }
  return y + 8;
}

/** Render to a 1-bit raster at the paper's dot width. Browser only. */
export function renderReceiptRaster(m: ReceiptModel, paper: PaperWidth): MonoRaster {
  const width = PAPER_DOTS[paper];
  const scale = paper === 58 ? 0.72 : 1;
  const ops = receiptOps(m).map((o) => ("size" in o ? { ...o, size: Math.round(o.size * scale) } : o));
  const rtl = m.locale === "ar";
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.textBaseline = "top";
  const height = layout(probe, ops, width, rtl, false);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#000";
  ctx.textBaseline = "top";
  layout(ctx, ops, width, rtl, true);
  const img = ctx.getImageData(0, 0, width, height);
  return trimRaster(toMonoRaster(img.data, width, height));
}
