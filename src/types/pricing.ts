/** Pricing module types — frontend-local persistence (browser demo). */

export type PricingCurrency = "USD" | "EGP";

export type PriceListStatus = "active" | "inactive";

export interface PriceListItem {
  itemId: string;
  price: number;
  currency: PricingCurrency;
  effectiveFrom: string;
  effectiveTo: string | null;
  /** §27 — approved FX (EGP per USD) in force when this line was last priced. */
  fxEgpPerUsd?: number | null;
  /** ISO-8601 timestamp of the last price write on this line. */
  updatedAt?: string | null;
}

/**
 * §27 calculation basis used as the default when pricing lines on a list:
 * manual entry, USD × approved FX, or cost × (1 + margin %).
 */
export type PriceListBasis = "manual" | "fx_linked" | "margin_on_cost";

/** A manual price write held for `selling_price_change` approval (TA2-APW). */
export interface PendingPriceChange {
  requestId: string;
  itemId: string;
  price: number;
  currency: PricingCurrency;
  previousPrice: number | null;
  changePct: number | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  reason: string;
  requestedAt: string;
}

export interface PriceList {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  /** Default currency when adding lines. */
  currency: PricingCurrency;
  status: PriceListStatus;
  /** Defaults to `manual` for lists stored before the basis existed. */
  basis?: PriceListBasis;
  /** Default target margin % for `margin_on_cost` (item margin wins when set). */
  defaultMarginPct?: number | null;
  notes?: string;
  items: PriceListItem[];
  /** Price changes waiting on an approval decision. */
  pending?: PendingPriceChange[];
  createdAt: string;
  updatedAt: string;
}

export type PriceHistorySource =
  | "price_list_manual"
  | "bulk_update"
  | "auto_reprice";

export interface PriceHistoryEntry {
  id: string;
  /** ISO-8601 UTC with milliseconds */
  at: string;
  priceListId: string;
  priceListCode: string;
  itemId: string;
  itemCode: string;
  previousPrice: number | null;
  newPrice: number;
  currency: PricingCurrency;
  /** Approved FX (EGP per USD) before this change when known. */
  previousFxEgpPerUsd: number | null;
  /** Approved FX (EGP per USD) after/at this change when known. */
  newFxEgpPerUsd: number | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  source: PriceHistorySource;
  sourceRef: string | null;
  /** §31 — change reason when the user recorded one. */
  reason?: string | null;
  summaryEn: string;
  summaryAr: string;
  userId: string;
  userNameEn: string;
  userNameAr: string;
}

export type BulkUpdateMode = "percent" | "absolute";

export type BulkPriceUpdateStatus = "preview" | "applied" | "cancelled";

export interface BulkPricePreviewLine {
  itemId: string;
  itemCode: string;
  previousPrice: number;
  newPrice: number;
  currency: PricingCurrency;
}

export interface BulkPriceUpdateJob {
  id: string;
  priceListId: string;
  priceListCode: string;
  mode: BulkUpdateMode;
  /** Percent (e.g. 5 = +5%) or absolute delta signed. */
  value: number;
  currency: PricingCurrency;
  status: BulkPriceUpdateStatus;
  createdAt: string;
  appliedAt: string | null;
  previewLines: BulkPricePreviewLine[];
}

export type AutoRepriceRuleType = "margin_on_cost" | "fx_linked";

export interface AutoRepriceRule {
  id: string;
  nameEn: string;
  nameAr: string;
  priceListId: string;
  ruleType: AutoRepriceRuleType;
  /** Used when ruleType = margin_on_cost */
  marginPct: number;
  currency: PricingCurrency;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AutoRepricePreviewLine {
  itemId: string;
  itemCode: string;
  previousPrice: number;
  proposedPrice: number;
  currency: PricingCurrency;
  reasonEn: string;
  reasonAr: string;
}

export interface PriceListFormValues {
  code: string;
  nameEn: string;
  nameAr: string;
  currency: PricingCurrency;
  status: PriceListStatus;
  basis?: PriceListBasis;
  defaultMarginPct?: string;
  notes?: string;
  /** Create only: seed lines from another list. */
  copyFromListId?: string;
}

export interface PriceListItemFormValues {
  itemId: string;
  price: string;
  currency: PricingCurrency;
  effectiveFrom: string;
  effectiveTo: string;
}