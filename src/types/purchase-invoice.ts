/** Frontend-local supplier purchase invoices — not server GL. */

export type PurchaseInvoiceStatus = "draft" | "posted" | "void";

/**
 * `matched` — classic PO→GR→invoice (qty capped by received).
 * `direct` — employee creates the invoice first; a linked commitment PO
 * backs goods receipt / inventory posting (Annex §6.1 document preserved).
 */
export type PurchaseInvoiceOrigin = "matched" | "direct";

/**
 * `credit` — AP stays open; optional treasury is the account a later payment uses.
 * `cash` / `bank_transfer` — posting settles the invoice from that account.
 * Frontend-local balances only — not a server general ledger.
 */
export type PurchasePaymentMethod = "credit" | "cash" | "bank_transfer";

export interface PurchaseInvoiceLine {
  id: string;
  itemId: string;
  itemCode: string;
  descriptionEn: string;
  descriptionAr: string;
  quantity: number;
  unitPrice: number;
  /** Linked goods-receipt id when matched (optional). */
  goodsReceiptId: string | null;
}

export interface PurchaseInvoiceRecord {
  id: string;
  number: string;
  supplierId: string;
  purchaseOrderId: string;
  goodsReceiptIds: string[];
  supplierInvoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  currency: "USD" | "EGP";
  status: PurchaseInvoiceStatus;
  /** Default receiving warehouse preference (direct invoices). */
  warehouseId: string;
  origin: PurchaseInvoiceOrigin;
  notes: string;
  lines: PurchaseInvoiceLine[];
  /**
   * How this invoice is settled against cashboxes / bank accounts.
   * Missing on older browser records — treated as credit.
   */
  paymentMethod?: PurchasePaymentMethod;
  /** Active cashbox the payment is drawn from (`cash`, or credit designated later). */
  cashboxId?: string | null;
  /** Active bank account the payment is drawn from (`bank_transfer`, or credit). */
  bankAccountId?: string | null;
  /** Posted supplier payment created when cash / bank settlement runs. */
  settlementPaymentId?: string | null;
  /**
   * Amount paid immediately on post (cash / bank only). Null = full invoice total.
   * Any remainder stays open on AP.
   */
  settlementAmount?: number | null;
  /** Remaining unpaid amount after linked payments (posted invoices). */
  outstandingAmount: number;
  postedAt: string | null;
  voidedAt: string | null;
  /** DEC-TA3-D01 — draft that replaces a posted invoice ("edit posted"). */
  revisionOf?: string | null;
  /** Set on the voided invoice that an edit replaced. */
  revisedBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseInvoiceFormValues {
  supplierId: string;
  purchaseOrderId: string;
  goodsReceiptIds: string[];
  supplierInvoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  currency: "USD" | "EGP";
  notes: string;
  /** Defaults to credit when omitted (existing callers). */
  paymentMethod?: PurchasePaymentMethod;
  cashboxId?: string;
  bankAccountId?: string;
  /** Cash / bank only. Empty = pay the full invoice total. */
  settlementAmount?: string;
  lines: Array<{
    itemId: string;
    quantity: string;
    unitPrice: string;
    goodsReceiptId?: string;
  }>;
}

/** Employee-facing direct purchase invoice create (no prior PO required). */
export interface DirectPurchaseInvoiceFormValues {
  supplierId: string;
  warehouseId: string;
  supplierInvoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  currency: "USD" | "EGP";
  notes: string;
  paymentMethod?: PurchasePaymentMethod;
  cashboxId?: string;
  bankAccountId?: string;
  /** Cash / bank only. Empty = pay the full invoice total. */
  settlementAmount?: string;
  lines: Array<{
    itemId: string;
    quantity: string;
    unitPrice: string;
  }>;
}

export type PurchaseInvoiceMatchState =
  | "matched"
  | "partial"
  | "quantity_mismatch"
  | "price_mismatch"
  | "pending_review";
