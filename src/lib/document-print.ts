import {
  ensureBrandLogoDataUrl,
  getBrandLogoSrcSync,
  prefetchBrandLogo,
} from "@/lib/brand-logo";
import { downloadBlob } from "@/lib/download-blob";
import { buildDocumentHtml } from "@/lib/document-html";
import type { DocumentExportModel } from "@/lib/document-export-model";

export type DocumentPrintOptions = {
  /** Include Code 128 barcode of the document id. */
  withBarcode?: boolean;
};

function buildHtmlNow(
  model: DocumentExportModel,
  options?: DocumentPrintOptions,
): string {
  // Sync path keeps download/print inside the user gesture.
  // Prefetch warms a compact data URL; cold path uses absolute logo URL.
  prefetchBrandLogo();
  return buildDocumentHtml(model, {
    logoSrc: getBrandLogoSrcSync(),
    withBarcode: options?.withBarcode,
  });
}

function documentFilename(
  model: DocumentExportModel,
  options?: DocumentPrintOptions,
): string {
  return `${model.fileStem}${options?.withBarcode ? "-barcode" : ""}.html`;
}

/**
 * PDF export: download a printable HTML document immediately (sync).
 *
 * Frontend-only: users Save as PDF from the browser print dialog / file.
 * Does not open a preview tab (that was slow and often blocked after await).
 * Header uses cached compact logo when warm, else absolute official logo URL.
 */
export function openDocumentPdf(
  model: DocumentExportModel,
  options?: DocumentPrintOptions,
): boolean {
  try {
    const html = buildHtmlNow(model, options);
    downloadBlob(
      new Blob([html], { type: "text/html;charset=utf-8" }),
      documentFilename(model, options),
    );
    // Warm compact embed for the next export (does not block this click).
    void ensureBrandLogoDataUrl();
    return true;
  } catch {
    return false;
  }
}

/**
 * Print via a hidden iframe — no popup blocker, works inside table overflow.
 * Builds HTML synchronously so print stays tied to the click gesture.
 */
export function printDocument(
  model: DocumentExportModel,
  options?: DocumentPrintOptions,
): boolean {
  try {
    const html = buildHtmlNow(model, options);
    void ensureBrandLogoDataUrl();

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
        documentFilename(model, options),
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

    // Short delay so the iframe document paints; keep it brief for snappy UX.
    window.setTimeout(triggerPrint, 120);
    return true;
  } catch {
    return false;
  }
}
