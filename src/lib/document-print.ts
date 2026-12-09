import { downloadBlob } from "@/lib/download-blob";
import { buildDocumentHtml } from "@/lib/document-html";
import type { DocumentExportModel } from "@/lib/document-export-model";

/**
 * Open a branded print/PDF layout in a new tab.
 *
 * Uses `window.open("")` + `document.write` (no `noopener`) so the handle is
 * usable. Blob URLs alone often leave an empty about:blank tab in embedded
 * browsers / strict popup policies. Falls back to downloading .html.
 */
export function openDocumentPdf(model: DocumentExportModel): boolean {
  try {
    const html = buildDocumentHtml(model);
    const win = window.open("", "_blank");
    if (win) {
      try {
        win.document.open();
        win.document.write(html);
        win.document.close();
        try {
          win.focus();
        } catch {
          /* ignore */
        }
        return true;
      } catch {
        try {
          win.close();
        } catch {
          /* ignore */
        }
      }
    }

    downloadBlob(
      new Blob([html], { type: "text/html;charset=utf-8" }),
      `${model.fileStem}.html`,
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Print via a hidden iframe — no popup blocker, works inside table overflow.
 */
export function printDocument(model: DocumentExportModel): boolean {
  try {
    const html = buildDocumentHtml(model);
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText =
      "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;";
    document.body.appendChild(iframe);

    const win = iframe.contentWindow;
    const doc = iframe.contentDocument ?? win?.document;
    if (!win || !doc) {
      iframe.remove();
      // Last resort: open printable tab / download.
      return openDocumentPdf(model);
    }

    doc.open();
    doc.write(html);
    doc.close();

    const cleanup = () => {
      window.setTimeout(() => {
        try {
          iframe.remove();
        } catch {
          /* ignore */
        }
      }, 1500);
    };

    const triggerPrint = () => {
      try {
        win.focus();
        win.print();
      } finally {
        cleanup();
      }
    };

    // Allow Cairo font + layout to settle before print.
    window.setTimeout(triggerPrint, 400);
    return true;
  } catch {
    return false;
  }
}
