/** Annex 03 Module 03 — settlement discounts (TA3-SDS). */

/** allowed = خصم مسموح به (customer) · earned = خصم مكتسب (supplier). */
export type SettlementDiscountKind = "allowed" | "earned";

export type SettlementDiscountStatus = "draft" | "posted" | "void";

export interface SettlementDiscountRecord {
  id: string;
  number: string;
  kind: SettlementDiscountKind;
  /** Customer id (allowed) or supplier id (earned). */
  partyId: string;
  currency: "USD" | "EGP";
  documentDate: string;
  amount: number;
  /** Optional linked posted sales invoice (allowed only). */
  salesInvoiceId: string | null;
  /** Optional linked posted purchase invoice (earned only). */
  purchaseInvoiceId: string | null;
  /** Amount taken off the purchase invoice's stored outstanding on post. */
  appliedToInvoice: number;
  notes: string;
  status: SettlementDiscountStatus;
  postedAt: string | null;
  voidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SettlementDiscountFormValues {
  kind: SettlementDiscountKind;
  partyId: string;
  currency: "USD" | "EGP";
  documentDate: string;
  amount: string;
  /** Linked invoice id (sales for allowed, purchase for earned) or "". */
  invoiceId: string;
  notes: string;
}
