/** Pricing module types — frontend-local persistence (browser demo). */

export type PricingCurrency = "USD" | "EGP";

export type PriceListStatus = "active" | "inactive";

export interface PriceListItem {
  itemId: string;
  price: number;
  currency: PricingCurrency;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface PriceList {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  /** Default currency when adding lines. */
  currency: PricingCurrency;
  status: PriceListStatus;
  items: PriceListItem[];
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
}

export interface PriceListItemFormValues {
  itemId: string;
  price: string;
  currency: PricingCurrency;
  effectiveFrom: string;
  effectiveTo: string;
}