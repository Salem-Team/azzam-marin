import { buildDocumentHtml } from "@/lib/document-html";
import type { DocumentExportModel } from "@/lib/document-export-model";

function openDocumentWindow(
  model: DocumentExportModel,
  options?: { autoprint?: boolean },
): Window | null {
  const html = buildDocumentHtml(model);
  const features =
    "noopener,noreferrer,width=960,height=820,menubar=no,toolbar=no,location=no,status=no";
  const win = window.open("", "_blank", features);
  if (!win) return null;
  win.document.open();
  win.document.write(
    options?.autoprint
      ? html.replace("<html ", '<html data-autoprint="1" ').replace(
          "location.search.indexOf(\"autoprint=1\")",
          "true || location.search.indexOf(\"autoprint=1\")",
        )
      : html,
  );
  win.document.close();
  try {
    win.focus();
  } catch {
    /* ignore */
  }
  return win;
}

/** Print-ready branded document. */
export function printDocument(model: DocumentExportModel): boolean {
  const win = openDocumentWindow(model, { autoprint: true });
  return Boolean(win);
}

/**
 * PDF path for frontend-only: opens the same professional print layout
 * so the user can Save as PDF from the browser print dialog (Arabic-safe).
 */
export function openDocumentPdf(model: DocumentExportModel): boolean {
  return printDocument(model);
}
