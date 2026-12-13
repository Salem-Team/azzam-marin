/**
 * Document-level foreign currencies on sales invoices (Annex 03 D-03 ·
 * DEC-TA3-D03 = legacy parity, invoice-level).
 *
 * A sales invoice can be priced and printed in EUR / GBP / TRY at an entered
 * rate (units of the booking currency per 1 foreign unit). The books stay in
 * the booking currency (USD or EGP): stock, AR, treasury and reports read the
 * converted base values, and the foreign figures are kept on the invoice for
 * display and reprint. Item list prices per foreign currency are optional; the
 * fallback converts the USD list price at the invoice rate.
 */

import { getBrowserLocalStorage } from "@/lib/browser-entity-store";
import type { ForeignCurrencyCode } from "@/lib/format";

export type { ForeignCurrencyCode } from "@/lib/format";

// Client decision 2026-12-13: only EGP + USD are offered; stored EUR/GBP/TRY invoices still render.
export const FOREIGN_CURRENCIES: readonly ForeignCurrencyCode[] = [];

export function isForeignCurrency(v: unknown): v is ForeignCurrencyCode {
  return v === "EUR" || v === "GBP" || v === "TRY";
}

export const FX_MEMORY_KEY = "azzam-marine:fx-doc-rates:v1";

/** Last rate used per foreign currency (USD per unit) — prefill only. */
export function rememberedFxRate(code: ForeignCurrencyCode): string {
  const ls = getBrowserLocalStorage();
  if (!ls) return "";
  try {
    const map = JSON.parse(ls.getItem(FX_MEMORY_KEY) ?? "{}") as Record<string, number>;
    const v = map[code];
    return typeof v === "number" && v > 0 ? String(v) : "";
  } catch {
    return "";
  }
}

export function rememberFxRate(code: ForeignCurrencyCode, rate: number): void {
  const ls = getBrowserLocalStorage();
  if (!ls || !(rate > 0)) return;
  try {
    const map = JSON.parse(ls.getItem(FX_MEMORY_KEY) ?? "{}") as Record<string, number>;
    map[code] = rate;
    ls.setItem(FX_MEMORY_KEY, JSON.stringify(map));
  } catch {
    /* prefill memory is best-effort */
  }
}

/** Foreign list price: item's own price in that currency, else USD list ÷ rate. */
export function foreignListPrice(
  item: { sellUsd?: number | null; sellPrices?: Partial<Record<ForeignCurrencyCode, number>> | null } | null | undefined,
  code: ForeignCurrencyCode,
  usdPerUnit: number,
): number | null {
  if (!item) return null;
  const own = item.sellPrices?.[code];
  if (typeof own === "number" && own > 0) return own;
  if (typeof item.sellUsd === "number" && item.sellUsd > 0 && usdPerUnit > 0) return Math.round((item.sellUsd / usdPerUnit) * 100) / 100;
  return null;
}

/** Base amount for a foreign amount at `rate` (base units per foreign unit), 4 dp. */
export function toBase(amount: number, rate: number): number {
  return Math.round(amount * rate * 10000) / 10000;
}
