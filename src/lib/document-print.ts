import { downloadBlob } from "@/lib/download-blob";
import { buildDocumentHtml } from "@/lib/document-html";
import type { DocumentExportModel } from "@/lib/document-export-model";

/**
 * PDF export: always download a printable HTML document, and best-effort open
 * a preview tab via document.write (no noopener — that returns a null handle).
 *
 * Frontend-only: users Save as PDF from the browser print dialog / preview.
 */
export function openDocumentPdf(model: DocumentExportModel): boolean {
  try {
    const html = buildDocumentHtml(model);
    const filename = `${model.fileStem}.html`;

    // Guaranteed deliverable — works when popups / blob tabs are blocked.
    downloadBlob(new Blob([html], { type: "text/html;charset=utf-8" }), filename);

    try {
      const win = window.open("", "_blank");
      if (win?.document) {
        win.document.open();
        win.document.write(html);
        win.document.close();
        try {
          win.focus();
        } catch {
          /* ignore */
        }
      }
    } catch {
      /* download already succeeded */
    }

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
      downloadBlob(
        new Blob([html], { type: "text/html;charset=utf-8" }),
        `${model.fileStem}.html`,
      );
      return true;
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

    window.setTimeout(triggerPrint, 400);
    return true;
  } catch {
    return false;
  }
}
