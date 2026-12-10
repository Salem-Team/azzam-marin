import { tdx } from "@/i18n/document-export";
import { buildCode128Svg } from "@/lib/barcode-code128";
import { documentBrandLogoSrc } from "@/lib/brand-logo";
import type { DocumentExportModel } from "@/lib/document-export-model";

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cellText(value: string | number | null | undefined): string {
  if (value == null || value === "") return "—";
  return String(value);
}

/**
 * Branded bilingual print/PDF HTML for invoices and reports.
 * Uses system/Cairo-capable fonts so Arabic renders correctly.
 * Always stamps the official AZZAM MARINE logo in the document header.
 */
export function buildDocumentHtml(
  model: DocumentExportModel,
  options?: { logoSrc?: string; withBarcode?: boolean },
): string {
  const dir = model.locale === "ar" ? "rtl" : "ltr";
  const lang = model.locale === "ar" ? "ar" : "en";
  const logoSrc = options?.logoSrc?.trim() || documentBrandLogoSrc();
  const withBarcode = Boolean(options?.withBarcode);
  const barcodeValue = model.documentId || model.title;
  const barcodeHtml = withBarcode
    ? `<div class="barcode-block" dir="ltr">
        ${buildCode128Svg(barcodeValue)}
        <div class="barcode-caption">${escapeHtml(tdx(model.locale, "dx.barcode"))}</div>
      </div>`
    : "";
  const generated = new Date().toLocaleString(
    model.locale === "ar" ? "ar-EG" : "en-GB",
    {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    },
  );

  const metaHtml = model.meta
    .map(
      (field) => `
      <div class="meta-item">
        <div class="meta-label">${escapeHtml(field.label)}</div>
        <div class="meta-value">${escapeHtml(field.value)}</div>
      </div>`,
    )
    .join("");

  const headCells = model.columns
    .map((col) => {
      const align = col.align ?? "start";
      return `<th class="align-${align}">${escapeHtml(col.label)}</th>`;
    })
    .join("");

  const bodyRows =
    model.rows.length === 0
      ? `<tr><td colspan="${model.columns.length}" class="empty">${escapeHtml(
          model.locale === "ar" ? "لا توجد بنود." : "No lines.",
        )}</td></tr>`
      : model.rows
          .map((row) => {
            const tds = model.columns
              .map((col) => {
                const align = col.align ?? "start";
                const raw = cellText(row.cells[col.key]);
                const ltr =
                  align === "end" || /[0-9]/.test(raw)
                    ? ` dir="ltr"`
                    : "";
                return `<td class="align-${align}"${ltr}>${escapeHtml(raw)}</td>`;
              })
              .join("");
            return `<tr>${tds}</tr>`;
          })
          .join("");

  const totalsHtml =
    model.totals && model.totals.length > 0
      ? `<div class="totals">
        ${model.totals
          .map(
            (t) => `
          <div class="total-row">
            <span class="total-label">${escapeHtml(t.label)}</span>
            <span class="total-value" dir="ltr">${escapeHtml(t.value)}</span>
          </div>`,
          )
          .join("")}
      </div>`
      : "";

  const notesHtml = model.notes?.trim()
    ? `<div class="notes">
        <div class="notes-label">${escapeHtml(tdx(model.locale, "dx.notes"))}</div>
        <div class="notes-body">${escapeHtml(model.notes.trim())}</div>
      </div>`
    : "";

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(model.title)} — ${escapeHtml(tdx(model.locale, "dx.company"))}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    :root {
      --navy: #012652;
      --navy-mid: #0a3a72;
      --blue: #0875e1;
      --page: #f1f6fc;
      --line: #d8e5f3;
      --text: #12345a;
      --muted: #60758f;
      --surface: #ffffff;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--page);
      color: var(--text);
      font-family: Cairo, "Segoe UI", Tahoma, sans-serif;
      font-size: 13px;
      line-height: 1.45;
    }
    .sheet {
      width: min(920px, 100%);
      margin: 18px auto;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 10px 28px rgba(1, 38, 82, 0.08);
    }
    .brand {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 18px 22px;
      background: linear-gradient(105deg, var(--navy) 0%, var(--navy-mid) 55%, #0875e1 160%);
      color: #fff;
    }
    .brand-mark {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }
    .brand-logo {
      width: 52px;
      height: 52px;
      border-radius: 999px;
      object-fit: cover;
      object-position: center;
      background: #fff;
      border: 2px solid rgba(255,255,255,0.45);
      flex-shrink: 0;
    }
    .brand-name {
      font-size: 20px;
      font-weight: 800;
      letter-spacing: 0.04em;
      margin: 0;
    }
    .brand-tag {
      margin: 4px 0 0;
      font-size: 12px;
      opacity: 0.92;
    }
    .brand-kind {
      text-align: end;
      flex-shrink: 0;
    }
    .kind-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 10px;
      border-radius: 999px;
      background: rgba(255,255,255,0.14);
      border: 1px solid rgba(255,255,255,0.22);
      font-size: 12px;
      font-weight: 700;
    }
    .doc-head {
      padding: 18px 22px 8px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 1px solid var(--line);
    }
    .barcode-block {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 12px 22px 4px;
      border-bottom: 1px solid var(--line);
    }
    .barcode-block svg {
      max-width: 100%;
      height: auto;
    }
    .barcode-caption {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--muted);
    }
    .doc-title {
      margin: 0;
      font-size: 24px;
      font-weight: 800;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
    }
    .doc-sub {
      margin: 6px 0 0;
      color: var(--muted);
      font-size: 12.5px;
    }
    .status {
      align-self: start;
      padding: 5px 10px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--blue) 12%, white);
      color: var(--navy);
      border: 1px solid color-mix(in srgb, var(--blue) 22%, white);
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
    }
    .meta {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px 18px;
      padding: 16px 22px;
    }
    .meta-label {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--muted);
    }
    .meta-value {
      margin-top: 3px;
      font-size: 13px;
      font-weight: 600;
      word-break: break-word;
    }
    .section-title {
      padding: 0 22px 8px;
      font-size: 12px;
      font-weight: 800;
      color: var(--navy);
    }
    table {
      width: calc(100% - 44px);
      margin: 0 22px 18px;
      border-collapse: collapse;
      border: 1px solid var(--line);
      border-radius: 10px;
      overflow: hidden;
    }
    thead th {
      background: color-mix(in srgb, var(--blue) 10%, white);
      color: var(--navy);
      font-size: 11.5px;
      font-weight: 800;
      padding: 10px 12px;
      border-bottom: 1px solid var(--line);
      text-align: start;
    }
    tbody td {
      padding: 10px 12px;
      border-bottom: 1px solid var(--line);
      vertical-align: top;
    }
    tbody tr:last-child td { border-bottom: none; }
    tbody tr:nth-child(even) td {
      background: color-mix(in srgb, var(--page) 70%, white);
    }
    .align-end { text-align: end; }
    .align-center { text-align: center; }
    .align-start { text-align: start; }
    .empty {
      text-align: center;
      color: var(--muted);
      padding: 22px 12px !important;
    }
    .totals {
      margin: 0 22px 18px;
      margin-inline-start: auto;
      width: min(320px, 100%);
      border: 1px solid var(--line);
      border-radius: 10px;
      overflow: hidden;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 12px;
      border-bottom: 1px solid var(--line);
    }
    .total-row:last-child {
      border-bottom: none;
      background: color-mix(in srgb, var(--navy) 6%, white);
      font-weight: 800;
    }
    .total-label { color: var(--muted); font-weight: 700; }
    .total-value { font-variant-numeric: tabular-nums; font-weight: 800; }
    .notes {
      margin: 0 22px 18px;
      padding: 12px 14px;
      border: 1px dashed var(--line);
      border-radius: 10px;
      background: color-mix(in srgb, var(--page) 65%, white);
    }
    .notes-label {
      font-size: 11px;
      font-weight: 800;
      color: var(--muted);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .notes-body { margin-top: 6px; white-space: pre-wrap; }
    .foot {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 22px 16px;
      border-top: 1px solid var(--line);
      color: var(--muted);
      font-size: 11.5px;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 5;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding: 10px 14px;
      background: rgba(241, 246, 252, 0.92);
      backdrop-filter: blur(6px);
      border-bottom: 1px solid var(--line);
    }
    .toolbar button {
      appearance: none;
      border: 1px solid var(--line);
      background: #fff;
      color: var(--navy);
      border-radius: 8px;
      padding: 8px 12px;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
    .toolbar button.primary {
      background: var(--blue);
      border-color: var(--blue);
      color: #fff;
    }
    @media print {
      body { background: #fff; }
      .toolbar { display: none !important; }
      .sheet {
        margin: 0;
        width: 100%;
        border: none;
        border-radius: 0;
        box-shadow: none;
      }
      @page { margin: 12mm; }
    }
    @media (max-width: 720px) {
      .meta { grid-template-columns: 1fr 1fr; }
      table { width: calc(100% - 24px); margin-inline: 12px; }
      .brand, .doc-head, .barcode-block, .meta, .section-title, .notes, .foot { padding-inline: 14px; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button type="button" class="primary" onclick="window.print()">${escapeHtml(
      tdx(model.locale, "dx.print"),
    )}</button>
  </div>
  <article class="sheet">
    <header class="brand">
      <div class="brand-mark">
        <img
          class="brand-logo"
          src="${escapeHtml(logoSrc)}"
          alt="${escapeHtml(tdx(model.locale, "dx.company"))}"
          width="52"
          height="52"
        />
        <div>
          <p class="brand-name">${escapeHtml(tdx(model.locale, "dx.company"))}</p>
          <p class="brand-tag">${escapeHtml(tdx(model.locale, "dx.tagline"))}</p>
        </div>
      </div>
      <div class="brand-kind">
        <span class="kind-pill">${escapeHtml(model.kindLabel)}</span>
      </div>
    </header>

    <div class="doc-head">
      <div>
        <h1 class="doc-title" dir="ltr">${escapeHtml(model.title)}</h1>
        ${
          model.subtitle
            ? `<p class="doc-sub">${escapeHtml(model.subtitle)}</p>`
            : ""
        }
      </div>
      ${
        model.statusLabel
          ? `<span class="status">${escapeHtml(model.statusLabel)}</span>`
          : ""
      }
    </div>

    ${barcodeHtml}

    <section class="meta" aria-label="${escapeHtml(tdx(model.locale, "dx.meta"))}">
      ${metaHtml}
    </section>

    <div class="section-title">${escapeHtml(tdx(model.locale, "dx.lines"))}</div>
    <table>
      <thead><tr>${headCells}</tr></thead>
      <tbody>${bodyRows}</tbody>
    </table>

    ${totalsHtml}
    ${notesHtml}

    <footer class="foot">
      <span>${escapeHtml(tdx(model.locale, "dx.generated"))}: <span dir="ltr">${escapeHtml(generated)}</span></span>
      <span dir="ltr">${escapeHtml(model.documentId)}</span>
    </footer>
  </article>
  <script>
    window.addEventListener("load", function () {
      if (location.search.indexOf("autoprint=1") !== -1) {
        setTimeout(function () { window.print(); }, 250);
      }
    });
  </script>
</body>
</html>`;
}
