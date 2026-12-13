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

/** Unicode right-to-left isolate (RLI … PDI). */
const RLI = "\u2067";
const PDI = "\u2069";

/**
 * Arabic date/time strings mix Arabic words with Latin digits. Many tables show
 * them inside `dir="ltr"` cells, where the browser reorders the runs
 * ("ديسمبر 2026، 8:50 م 11"). Wrapping the string in an RTL isolate keeps the
 * reading order "11 ديسمبر 2026 • 8:50 م" in any container direction.
 */
function isolateRtl(text: string, locale: Locale): string {
  if (locale !== "ar" || !text) return text;
  return `${RLI}${text}${PDI}`;
}

/** Strips bidi isolates (use for CSV / plain-text export if needed). */
export function stripBidiIsolates(text: string): string {
  return text.replace(/[\u2066-\u2069]/g, "");
}

function partsMap(parts: Intl.DateTimeFormatPart[]): Partial<Record<Intl.DateTimeFormatPartTypes, string>> {
  const out: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  for (const part of parts) {
    if (part.type !== "literal") out[part.type] = part.value;
  }
  return out;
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

/** Unsigned share / ownership percentage (no "+" — not a change rate). */
export function formatShare(value: number, locale: Locale = "en"): string {
  const formatted = new Intl.NumberFormat(localeTag(locale), {
    maximumFractionDigits: 2,
    numberingSystem: "latn",
  }).format(value);
  return `${formatted}%`;
}

/** Document-level foreign currencies (DEC-TA3-D03); books stay in USD / EGP. */
export type ForeignCurrencyCode = "EUR" | "GBP" | "TRY";
const FOREIGN_AR: Record<ForeignCurrencyCode, string> = { EUR: "يورو", GBP: "جنيه إسترليني", TRY: "ليرة" };

function foreignLabel(formatted: string, currency: ForeignCurrencyCode, locale: Locale): string {
  return locale === "ar" ? `${formatted} ${FOREIGN_AR[currency]}` : `${currency} ${formatted}`;
}

/** Format an amount in a named ISO currency (no silent cross-currency math). */
export function formatMoney(
  value: number,
  currency: "USD" | "EGP" | ForeignCurrencyCode,
  locale: Locale = "en",
): string {
  if (currency === "EGP") return formatEgp(value, locale);
  if (currency !== "USD") {
    return foreignLabel(new Intl.NumberFormat(localeTag(locale), { maximumFractionDigits: 0, numberingSystem: "latn" }).format(value), currency, locale);
  }
  const formatted = new Intl.NumberFormat(localeTag(locale), {
    maximumFractionDigits: 0,
    numberingSystem: "latn",
  }).format(value);
  // Explicit ISO code — avoids locale-odd forms like "$US" and keeps currency clear.
  return `USD ${formatted}`;
}

/**
 * Document money: whole amounts stay whole, amounts with cents always show two
 * decimals (17.5 → "USD 17.50"). `formatMoney` rounds to whole units, which on
 * invoices showed 17.50 as "USD 18" and 2 × 17.50 as "USD 35" (UI-N01).
 */
export function formatMoneyExact(
  value: number,
  currency: "USD" | "EGP" | ForeignCurrencyCode,
  locale: Locale = "en",
): string {
  const cents = Math.round(value * 100);
  const hasCents = cents % 100 !== 0;
  const formatted = new Intl.NumberFormat(localeTag(locale), {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
    numberingSystem: "latn",
  }).format(cents / 100);
  if (currency === "EGP") return locale === "ar" ? `${formatted} ج.م` : `EGP ${formatted}`;
  if (currency !== "USD") return foreignLabel(formatted, currency, locale);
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
  return isolateRtl(
    new Intl.DateTimeFormat(localeTag(locale), {
      year: "numeric",
      month: "short",
      day: "numeric",
      numberingSystem: "latn",
      ...(bare ? { timeZone: "UTC" } : { timeZone: PRODUCT_DISPLAY_TIMEZONE }),
    }).format(d),
    locale,
  );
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
  return isolateRtl(
    new Intl.DateTimeFormat(localeTag(locale), {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      numberingSystem: "latn",
      timeZone: PRODUCT_DISPLAY_TIMEZONE,
    }).format(d),
    locale,
  );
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
  return isolateRtl(
    new Intl.DateTimeFormat(localeTag(locale), {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      numberingSystem: "latn",
      timeZone: PRODUCT_DISPLAY_TIMEZONE,
    }).format(d),
    locale,
  );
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
  const fmt = new Intl.DateTimeFormat(localeTag(locale), {
    ...(options?.weekday ? { weekday: "short" as const } : {}),
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    numberingSystem: "latn",
    timeZone: PRODUCT_DISPLAY_TIMEZONE,
  });
  if (locale !== "ar") return fmt.format(d);
  // Explicit Arabic order: [weekday،] day month year • h:mm ص/م
  const p = partsMap(fmt.formatToParts(d));
  const date = [p.day, p.month, p.year].filter(Boolean).join(" ");
  const time = `${p.hour ?? ""}:${p.minute ?? ""} ${p.dayPeriod ?? ""}`.trim();
  const head = p.weekday ? `${p.weekday}، ${date}` : date;
  return isolateRtl(`${head} • ${time}`, locale);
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
