/** TA2-FY-* — Fiscal year master (browser-local demo). */

export type FiscalYearStatus = "open" | "closed";

export interface FiscalYearRecord {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  /** Inclusive ISO date YYYY-MM-DD */
  startDate: string;
  /** Inclusive ISO date YYYY-MM-DD */
  endDate: string;
  status: FiscalYearStatus;
  createdAt: string;
  updatedAt: string;
  closedAt?: string | null;
}

export interface FiscalYearFormValues {
  code: string;
  nameEn: string;
  nameAr: string;
  startDate: string;
  endDate: string;
}