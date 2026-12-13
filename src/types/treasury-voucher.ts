/**
 * General treasury deposit / withdrawal (Annex 03 Module 04 · TA3-GTM).
 * Browser-local, not a GL.
 */

export type TreasuryVoucherDirection = "deposit" | "withdrawal";
export type TreasuryVoucherStatus = "draft" | "posted" | "void";
export type TreasuryVoucherCurrency = "USD" | "EGP";
export type TreasuryVoucherFunding = "cashbox" | "bank";

/**
 * TA3-GTM-01/02/03 — closed classification list. Partner capital (TA2-PIC),
 * operating expenses (TA3-EXP), customer receipts and supplier payments have
 * their own screens and are deliberately absent here.
 */
export type TreasuryVoucherClassification =
  | "misc_income"
  | "refund_received"
  | "loan_received"
  | "other_deposit"
  | "loan_repayment"
  | "security_deposit"
  | "staff_advance"
  | "other_withdrawal";

export interface TreasuryVoucherRecord {
  id: string;
  number: string;
  direction: TreasuryVoucherDirection;
  classification: TreasuryVoucherClassification;
  amount: number;
  currency: TreasuryVoucherCurrency;
  cashboxId: string | null;
  bankAccountId: string | null;
  /** Who paid in / was paid — free text, never a customer or supplier record. */
  counterparty: string;
  documentDate: string;
  notes: string;
  status: TreasuryVoucherStatus;
  postedAt: string | null;
  voidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TreasuryVoucherFormValues {
  direction: TreasuryVoucherDirection;
  classification: TreasuryVoucherClassification | "";
  amount: string;
  currency: TreasuryVoucherCurrency;
  funding: TreasuryVoucherFunding;
  cashboxId: string;
  bankAccountId: string;
  counterparty: string;
  documentDate: string;
  notes: string;
}
