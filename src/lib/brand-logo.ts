/** Official AZZAM MARINE mark — public path only (do not redraw). */
export const AZZAM_MARINE_LOGO_PATH = "/brand/azzam-marine-logo.png";

/** Max edge for printable/HTML embeds — full 1024² mark is ~237KB and blocks downloads. */
const DOCUMENT_LOGO_MAX_EDGE = 160;
const DOCUMENT_LOGO_JPEG_QUALITY = 0.82;

let cachedDataUrl: string | null = null;
let inflight: Promise<string> | null = null;

/** Absolute logo URL for print/PDF documents (works with about:blank write). */
export function documentBrandLogoSrc(): string {
  if (cachedDataUrl) return cachedDataUrl;
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}${AZZAM_MARINE_LOGO_PATH}`;
  }
  return AZZAM_MARINE_LOGO_PATH;
}

/** Sync: cached compact data URL, else absolute path (no network wait). */
export function getBrandLogoSrcSync(): string {
  return cachedDataUrl ?? documentBrandLogoSrc();
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("logo-read"));
    reader.readAsDataURL(blob);
  });
}

/**
 * Downscale the official mark for HTML/print embeds so downloads stay small
 * and stay inside the click gesture (no multi-hundred-KB base64 wait).
 */
async function compactLogoDataUrl(blob: Blob): Promise<string> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") {
    return blobToDataUrl(blob);
  }
  try {
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(
      1,
      DOCUMENT_LOGO_MAX_EDGE / Math.max(bitmap.width, bitmap.height),
    );
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return blobToDataUrl(blob);
    }
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    // JPEG keeps embeds tiny; logo photo source is already JPEG bytes.
    return canvas.toDataURL("image/jpeg", DOCUMENT_LOGO_JPEG_QUALITY);
  } catch {
    return blobToDataUrl(blob);
  }
}

/**
 * Prefetch a compact logo data URL for offline/print HTML.
 * Safe to call repeatedly — caches after the first success.
 */
export async function ensureBrandLogoDataUrl(): Promise<string> {
  if (cachedDataUrl) return cachedDataUrl;
  if (inflight) return inflight;

  const fallback = documentBrandLogoSrc();
  inflight = (async () => {
    try {
      const res = await fetch(fallback, { cache: "force-cache" });
      if (!res.ok) return fallback;
      const blob = await res.blob();
      const dataUrl = await compactLogoDataUrl(blob);
      cachedDataUrl = dataUrl;
      return dataUrl;
    } catch {
      return fallback;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

/** Fire-and-forget warm cache (export menu mount / app idle). */
export function prefetchBrandLogo(): void {
  if (cachedDataUrl || typeof window === "undefined") return;
  void ensureBrandLogoDataUrl();
}
