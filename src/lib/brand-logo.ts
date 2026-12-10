/** Official AZZAM MARINE mark — public path only (do not redraw). */
export const AZZAM_MARINE_LOGO_PATH = "/brand/azzam-marine-logo.png";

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

/**
 * Prefetch logo as a data URL so downloaded .html and offline print still show the mark.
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
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error ?? new Error("logo-read"));
        reader.readAsDataURL(blob);
      });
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
