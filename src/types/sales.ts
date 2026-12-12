/** Sales invoices & returns — frontend-local documents linked to inventory ledger. */

export type SalesInvoiceStatus = "draft" | "posted" | "cancelled";
export type SalesPaymentMethod = "cash" | "credit" | "bank_transfer";
export type SalesReturnStatus =
  | "draft"
  | "posted"
  | "rejected"
  | "cancelled";
export type SalesReturnCondition = "sellable" | "damaged" | "quarantine";

export interface SalesInvoiceLine {
  itemId: string;
  itemCode: string;
  descriptionEn: string;
  descriptionAr: string;
  quantity: number;
  unitPrice: number;
  discount: number;
}

export interface SalesInvoiceRecord {
  id: string;
  number: string;
  customerId: string;
  warehouseId: string;
  invoiceDate: string;
  paymentMethod: SalesPaymentMethod;
  status: SalesInvoiceStatus;
  currency: "USD" | "EGP";
  notes: string;
  lines: SalesInvoiceLine[];
  /** Set when posted; used for idempotent stock issue. */
  stockPostedAt?: string;
  /** Set when cancelled after post; stock reversed. */
  stockReversedAt?: string;
  /**
   * Posted receipt voucher created for cash / bank_transfer settlement.
   * Credit sales leave this unset. Frontend-local — not a GL posting.
   */
  settlementReceiptId?: string | null;
  /** Optional salesperson (TA3-SLP-03); null = without salesperson. */
  salespersonId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SalesInvoiceFormValues {
  customerId: string;
  /** Optional salesperson (TA3-SLP-03); empty = without salesperson. */
  salespersonId?: string;
  warehouseId: string;
  invoiceDate: string;
  paymentMethod: SalesPaymentMethod;
  currency: "USD" | "EGP";
  notes: string;
  lines: Array<{
    itemId: string;
    quantity: string;
    unitPrice: string;
    discount: string;
  }>;
}

export interface SalesReturnLine {
  itemId: string;
  quantity: number;
  condition: SalesReturnCondition;
}

export interface SalesReturnRecord {
  id: string;
  number: string;
  invoiceId: string;
  warehouseId: string;
  returnDate: string;
  reason: string;
  status: SalesReturnStatus;
  notes: string;
  lines: SalesReturnLine[];
  stockPostedAt?: string;
  /**
   * FE financial impact snapshot stamped on post — AR credit amount derived
   * from the linked invoice line nets × returned qty (not a GL credit note).
   */
  financialCreditAmount?: number | null;
  financialCurrency?: "USD" | "EGP" | null;
  createdAt: string;
  updatedAt: string;
}

export interface SalesReturnFormValues {
  invoiceId: string;
  warehouseId: string;
  returnDate: string;
  reason: string;
  notes: string;
  lines: Array<{
    itemId: string;
    quantity: string;
    condition: SalesReturnCondition;
  }>;
}
