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
  /**
   * Credit sale only — amount paid at invoice time (legacy "المدفوع", DEC-TA3-D02).
   * Collected into a same-currency cashbox on post; the rest stays receivable.
   */
  paidAmount?: number | null;
  /**
   * DEC-TA3-D03 — invoice priced in a foreign currency. Books stay in `currency`
   * (USD); these are the foreign figures as entered, for display and reprint.
   */
  fx?: SalesInvoiceFx | null;
  /** DEC-TA3-D01 — set on the draft that replaces a posted invoice ("edit posted"). */
  revisionOf?: string | null;
  /** Set on the cancelled invoice that an edit replaced. */
  revisedBy?: string | null;
  /**
   * DEC-TA3-D11 — legacy F8 "فاتورة مبيعات فرعية": same numbering, stock and
   * money effect as a normal invoice; the receipt prints without the company
   * header and always prints on save.
   */
  subInvoice?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SalesInvoiceFx {
  currency: "EUR" | "GBP" | "TRY";
  /** USD per 1 foreign unit. */
  rate: number;
  /** Foreign unit price / discount per line, same order as `lines`. */
  lines: Array<{ unitPrice: number; discount: number }>;
  /** Foreign paid-now (credit sale). */
  paid: number | null;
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
  /** Credit sale only — paid now (DEC-TA3-D02); empty = nothing paid. */
  paidAmount?: string;
  /** DEC-TA3-D03 — foreign pricing currency; line prices and paid are then in it. */
  fxCurrency?: "" | "EUR" | "GBP" | "TRY";
  /** USD per 1 foreign unit. */
  fxRate?: string;
  /** DEC-TA3-D11 — legacy F8 sub sales invoice. */
  subInvoice?: boolean;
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
