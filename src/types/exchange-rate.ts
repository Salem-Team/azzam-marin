/** USD/EGP exchange rate record — frontend pricing support (Annex 01 §28). */

export interface ExchangeRateRecord {
  id: string;
  /** Units of EGP per 1 USD */
  egpPerUsd: number;
  effectiveDate: string;
  source: "manual" | "system" | "bank_demo";
  notes: string;
  createdAt: string;
  /** Session actor who recorded the rate (FE demo session until real auth). */
  createdByUserId: string;
  createdByNameEn: string;
  createdByNameAr: string;
  /** Last edit (ISO-8601 UTC) and its session actor — absent until edited. */
  updatedAt?: string | null;
  updatedByUserId?: string | null;
  updatedByNameEn?: string | null;
  updatedByNameAr?: string | null;
}

export interface ExchangeRateFormValues {
  egpPerUsd: string;
  effectiveDate: string;
  notes: string;
}
