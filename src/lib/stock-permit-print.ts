/**
 * A4 print layout for goods issue / receipt permits (DEC-TA3-D04).
 * Pure HTML string — printed through the browser print dialog (pos-print).
 */

import { buildCode128Svg } from "@/lib/barcode-code128";

export interface PermitPrintModel {
  locale: "en" | "ar";
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  title: string;
  number: string;
  status: string | null;
  meta: { label: string; value: string }[];
  columns: { no: string; code: string; item: string; qty: string };
  lines: { code: string; name: string; qty: string }[];
  totalLabel: string;
  total: string;
  notes: string;
  signatures: [string, string];
  printedBy: string;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function buildPermitHtml(m: PermitPrintModel): string {
  const dir = m.locale === "ar" ? "rtl" : "ltr";
  const rows = m.lines
    .map(
      (l, i) =>
        `<tr><td class="c">${i + 1}</td><td dir="ltr">${esc(l.code)}</td><td>${esc(l.name)}</td><td class="n" dir="ltr">${esc(l.qty)}</td></tr>`,
    )
    .join("");
  const meta = m.meta.map((x) => `<div><span>${esc(x.label)}</span><b>${esc(x.value)}</b></div>`).join("");
  return `<!doctype html><html lang="${m.locale}" dir="${dir}"><head><meta charset="utf-8"><title>${esc(m.number)}</title>
<style>
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;color:#0f1b2d;font-size:12px;margin:0}
.hd{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0b2545;padding-bottom:8px}
.co b{display:block;font-size:16px}
.co span{display:block;color:#475569;font-size:11px}
.ti{text-align:end}
.ti h1{margin:0;font-size:18px;color:#0b2545}
.ti .no{font-family:monospace;font-size:14px;font-weight:700}
.st{display:inline-block;margin-top:4px;padding:2px 8px;border:1px solid #b91c1c;color:#b91c1c;font-weight:700;border-radius:4px}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;margin:12px 0}
.meta div{display:flex;justify-content:space-between;gap:8px;border-bottom:1px dotted #cbd5e1;padding:3px 0}
.meta span{color:#475569}
table{width:100%;border-collapse:collapse;margin-top:6px}
th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:start}
th{background:#eef2f7;font-weight:700}
td.c{text-align:center;width:36px}
td.n,th.n{text-align:end;width:90px}
tfoot td{font-weight:700;background:#f8fafc}
.notes{margin-top:10px;white-space:pre-wrap}
.sg{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:48px}
.sg div{border-top:1px solid #0f1b2d;padding-top:6px;text-align:center;font-weight:600}
.ft{display:flex;justify-content:space-between;align-items:flex-end;margin-top:24px;color:#64748b;font-size:10.5px}
.ft svg{height:34px}
</style></head><body>
<div class="hd"><div class="co"><b>${esc(m.companyName)}</b>${m.companyAddress ? `<span>${esc(m.companyAddress)}</span>` : ""}${m.companyPhone ? `<span dir="ltr">${esc(m.companyPhone)}</span>` : ""}</div>
<div class="ti"><h1>${esc(m.title)}</h1><div class="no" dir="ltr">${esc(m.number)}</div>${m.status ? `<div class="st">${esc(m.status)}</div>` : ""}</div></div>
<div class="meta">${meta}</div>
<table><thead><tr><th class="c">${esc(m.columns.no)}</th><th>${esc(m.columns.code)}</th><th>${esc(m.columns.item)}</th><th class="n">${esc(m.columns.qty)}</th></tr></thead>
<tbody>${rows}</tbody>
<tfoot><tr><td colspan="3">${esc(m.totalLabel)}</td><td class="n" dir="ltr">${esc(m.total)}</td></tr></tfoot></table>
${m.notes ? `<div class="notes">${esc(m.notes)}</div>` : ""}
<div class="sg"><div>${esc(m.signatures[0])}</div><div>${esc(m.signatures[1])}</div></div>
<div class="ft"><span>${esc(m.printedBy)}</span><span dir="ltr">${buildCode128Svg(m.number, { height: 34, moduleWidth: 1.2 })}</span></div>
</body></html>`;
}
