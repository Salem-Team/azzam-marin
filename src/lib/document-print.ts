import { ensureBrandLogoDataUrl } from "@/lib/brand-logo";
import { downloadBlob } from "@/lib/download-blob";
import { buildDocumentHtml } from "@/lib/document-html";
import type { DocumentExportModel } from "@/lib/document-export-model";

async function htmlWithLogo(model: DocumentExportModel): Promise<string> {
  const logoSrc = await ensureBrandLogoDataUrl();
  return buildDocumentHtml(model, { logoSrc });
}

/**
 * PDF export: always download a printable HTML document, and best-effort open
 * a preview tab via document.write (no noopener — that returns a null handle).
 *
 * Frontend-only: users Save as PDF from the browser print dialog / preview.
 * Header always includes the official AZZAM MARINE logo.
 */
export function openDocumentPdf(model: DocumentExportModel): boolean {
  try {
    void (async () => {
      const html = await htmlWithLogo(model);
      const filename = `${model.fileStem}.html`;
      downloadBlob(
        new Blob([html], { type: "text/html;charset=utf-8" }),
        filename,
      );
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
    })();
    return true;
  } catch {
    return false;
  }
}

/**
 * Print via a hidden iframe — no popup blocker, works inside table overflow.
 * Logo is embedded as a data URL so print preview always shows the brand mark.
 */
export function printDocument(model: DocumentExportModel): boolean {
  try {
    void (async () => {
      const html = await htmlWithLogo(model);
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
        return;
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

      // Wait for logo + Cairo font before print.
      window.setTimeout(triggerPrint, 500);
    })();
    return true;
  } catch {
    return false;
  }
}
