/**
 * Shared browser download helper — one place for Blob → save-as.
 * Anchor must be in the document for Safari / some Chromium builds.
 * Keep this synchronous so callers stay inside the user-activation window.
 */

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  // Synchronous click — do not await anything before this in callers.
  a.click();
  a.remove();
  // Keep the object URL alive briefly so the browser can finish the save.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function downloadTextFile(
  text: string,
  filename: string,
  mime = "text/plain;charset=utf-8",
): void {
  downloadBlob(new Blob([text], { type: mime }), filename);
}

/** UTF-8 CSV with BOM so Excel opens Arabic cleanly. */
export function downloadCsvFile(csv: string, filename: string): void {
  const withBom = csv.charCodeAt(0) === 0xfeff ? csv : `\uFEFF${csv}`;
  downloadTextFile(withBom, filename, "text/csv;charset=utf-8");
}
