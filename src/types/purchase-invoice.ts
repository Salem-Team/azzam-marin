/** Frontend-local supplier purchase invoices — not server GL. */

export type PurchaseInvoiceStatus = "draft" | "posted" | "void";

/**
 * `matched` — classic PO→GR→invoice (qty capped by received).
 * `direct` — employee creates the invoice first; a linked commitment PO
 * backs goods receipt / inventory posting (Annex §6.1 document preserved).
 */
export type PurchaseInvoiceOrigin = "matched" | "direct";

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
  /** Remaining unpaid amount after linked payments (posted invoices). */
  outstandingAmount: number;
  postedAt: string | null;
  voidedAt: string | null;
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
