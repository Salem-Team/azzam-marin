/**
 * Shared browser download helper — one place for Blob → save-as.
 * Anchor must be in the document for Safari / some Chromium builds.
 */

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2_000);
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
