import type { Locale } from "@/types/i18n";

export {
  hasNonLatinDigits,
  normalizeNumericInput,
  toLatinDigits,
} from "@/lib/latin-digits";

/**
 * Product display timezone for clock fields.
 * Server Node often runs in UTC while browsers use the operator TZ; without a
 * fixed zone, `formatTime` / `formatDateTime` SSR HTML disagrees with hydrate
 * (React #418). AZZAM MARINE operations are Egypt-local.
 */
export const PRODUCT_DISPLAY_TIMEZONE = "Africa/Cairo";

/** BCP 47 tags used for all display formatting in the product. */
export function localeTag(locale: Locale = "en"): string {
  return locale === "ar" ? "ar-EG" : "en-GB";
}

function parseInstant(value: string | Date): Date | null {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatEgp(value: number, locale: Locale = "en"): string {
  const formatted = new Intl.NumberFormat(localeTag(locale), {
    maximumFractionDigits: 0,
    numberingSystem: "latn",
  }).format(value);
  return locale === "ar" ? `${formatted} ج.م` : `EGP ${formatted}`;
}

export function formatEgpCompact(value: number, locale: Locale = "en"): string {
  const abs = Math.abs(value);
  // Avoid "0.0M" for ordinary inventory/sales totals under one million.
  if (abs < 1_000) return formatEgp(value, locale);
  if (abs < 1_000_000) {
    const k = (value / 1_000).toFixed(abs >= 10_000 ? 0 : 1);
    return locale === "ar" ? `${k} ألف ج.م` : `EGP ${k}K`;
  }
  const n = (value / 1_000_000).toFixed(1);
  return locale === "ar" ? `${n} م ج.م` : `EGP ${n}M`;
}

export function formatPercent(value: number, locale: Locale = "en"): string {
  const sign = value > 0 ? "+" : "";
  const formatted = new Intl.NumberFormat(localeTag(locale), {
    maximumFractionDigits: 2,
    numberingSystem: "latn",
  }).format(value);
  return `${sign}${formatted}%`;
}

/** Format an amount in a named ISO currency (no silent cross-currency math). */
export function formatMoney(
  value: number,
  currency: "USD" | "EGP",
  locale: Locale = "en",
): string {
  if (currency === "EGP") return formatEgp(value, locale);
  const formatted = new Intl.NumberFormat(localeTag(locale), {
    maximumFractionDigits: 0,
    numberingSystem: "latn",
  }).format(value);
  // Explicit ISO code — avoids locale-odd forms like "$US" and keeps currency clear.
  return `USD ${formatted}`;
}

/**
 * Calendar date only (no clock).
 * Accepts `YYYY-MM-DD` or a full ISO instant (date portion only for bare dates).
 * Bare dates are parsed as UTC noon so SSR/client calendar labels stay aligned.
 */
export function formatIsoDate(iso: string, locale: Locale = "en"): string {
  if (iso == null || iso === "") return "—";
  const bare = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  let d: Date;
  if (bare) {
    const [y, m, day] = iso.split("-").map(Number);
    d = new Date(Date.UTC(y, m - 1, day, 12, 0, 0));
  } else {
    d = new Date(iso);
  }
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(localeTag(locale), {
    year: "numeric",
    month: "short",
    day: "numeric",
    numberingSystem: "latn",
    ...(bare ? { timeZone: "UTC" } : { timeZone: PRODUCT_DISPLAY_TIMEZONE }),
  }).format(d);
}

/**
 * Calendar date with weekday for chrome (topbar) — no clock.
 * Always Egypt product timezone so SSR/client labels stay aligned.
 */
export function formatDisplayDate(
  value: string | Date = new Date(),
  locale: Locale = "en",
): string {
  const d = parseInstant(value);
  if (!d) return typeof value === "string" ? value : "";
  return new Intl.DateTimeFormat(localeTag(locale), {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    numberingSystem: "latn",
    timeZone: PRODUCT_DISPLAY_TIMEZONE,
  }).format(d);
}

/**
 * Clock time — always 12-hour (EN: am/pm, AR: ص/م).
 * Product standard: never use 24-hour clock in UI.
 */
export function formatTime(
  value: string | Date,
  locale: Locale = "en",
): string {
  const d = parseInstant(value);
  if (!d) return typeof value === "string" ? value : "";
  return new Intl.DateTimeFormat(localeTag(locale), {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    numberingSystem: "latn",
    timeZone: PRODUCT_DISPLAY_TIMEZONE,
  }).format(d);
}

/**
 * Date + time — always 12-hour clock.
 * Set `weekday` for activity/timeline rows.
 */
export function formatDateTime(
  value: string | Date,
  locale: Locale = "en",
  options?: { weekday?: boolean },
): string {
  const d = parseInstant(value);
  if (!d) return typeof value === "string" ? value : "";
  return new Intl.DateTimeFormat(localeTag(locale), {
    ...(options?.weekday ? { weekday: "short" as const } : {}),
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    numberingSystem: "latn",
    timeZone: PRODUCT_DISPLAY_TIMEZONE,
  }).format(d);
}

/**
 * Locale-aware integer/count display (tabular-friendly when wrapped with `tabular-nums`).
 * Always uses Latin digits (`0–9`) so KPI zeros stay readable in Arabic UI
 * (Eastern Arabic `٠` is easy to mistake for an empty/missing value).
 */
export function formatCount(value: number, locale: Locale = "en"): string {
  return new Intl.NumberFormat(localeTag(locale), {
    numberingSystem: "latn",
  }).format(value);
}

/** Display-safe bank account / IBAN — keeps prefix & suffix, masks the middle. */
export function maskAccountNumber(value: string): string {
  const cleaned = value.replace(/\s+/g, "").trim();
  if (!cleaned) return "—";
  if (cleaned.length <= 8) return "••••";
  return `${cleaned.slice(0, 4)}••••${cleaned.slice(-4)}`;
}
