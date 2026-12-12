/**
 * Purchase return to supplier (Annex 03 Module 02, TA3-PRT).
 * Frontend-local browser record — not a server ledger.
 */

export type PurchaseReturnStatus = "draft" | "posted" | "void";

export interface PurchaseReturnLine {
  id: string;
  /** Source line on the linked purchase invoice. */
  invoiceLineId: string;
  itemId: string;
  itemCode: string;
  descriptionEn: string;
  descriptionAr: string;
  quantity: number;
  /** Unit cost taken from the invoice line (DEC-TA3-PRT-LC). */
  unitCost: number;
  /**
   * The item's current cost came from an import cost sheet; the return is
   * still valued at invoice line cost and landed cost is not reversed.
   */
  landedCostFlag: boolean;
}

export interface PurchaseReturnRecord {
  id: string;
  number: string;
  /** Linked posted purchase invoice (DEC-TA3-PRT-PI). */
  invoiceId: string;
  supplierId: string;
  currency: "USD" | "EGP";
  warehouseId: string;
  returnDate: string;
  reason: string;
  notes: string;
  status: PurchaseReturnStatus;
  lines: PurchaseReturnLine[];
  /** Total supplier credit (Σ qty × unit cost), set on post. */
  creditAmount: number;
  /** Portion that reduced the linked invoice's outstanding on post. */
  appliedToInvoice: number;
  postedAt: string | null;
  voidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseReturnFormValues {
  invoiceId: string;
  warehouseId: string;
  returnDate: string;
  reason: string;
  notes: string;
  lines: Array<{ invoiceLineId: string; quantity: string }>;
}
