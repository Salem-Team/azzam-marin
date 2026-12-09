import { buildDocumentHtml } from "@/lib/document-html";
import type { DocumentExportModel } from "@/lib/document-export-model";

/**
 * Open branded HTML in a new tab via Blob URL.
 * Avoids `window.open(..., "noopener")` which returns null and blocks document.write.
 */
export function openDocumentPdf(model: DocumentExportModel): boolean {
  try {
    const html = buildDocumentHtml(model);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const opened = window.open(url, "_blank");
    if (!opened) {
      // Popup blocked — fall back to same-tab navigation.
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    // Revoke after the new document has had time to load the blob.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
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
      return false;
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
