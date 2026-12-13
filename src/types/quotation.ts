/** Sales quotations — frontend-local documents; convert once to sales invoice draft. */

export type QuotationStatus =
  | "draft"
  | "sent"
  | "accepted"
  | "rejected"
  | "expired";

export interface QuotationLine {
  itemId: string;
  itemCode: string;
  descriptionEn: string;
  descriptionAr: string;
  quantity: number;
  unitPrice: number;
  discount: number;
}

export interface QuotationRecord {
  id: string;
  number: string;
  customerId: string;
  quoteDate: string;
  validUntil: string;
  currency: "USD" | "EGP";
  status: QuotationStatus;
  notes: string;
  lines: QuotationLine[];
  /** Set when an accepted quotation is converted to a sales invoice (once). */
  convertToInvoiceId?: string;
  /** Optional salesperson (TA3-SLP-03); null = without salesperson. */
  salespersonId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface QuotationFormValues {
  customerId: string;
  /** Optional salesperson (TA3-SLP-03). */
  salespersonId?: string;
  quoteDate: string;
  validUntil: string;
  currency: "USD" | "EGP";
  notes: string;
  lines: Array<{
    itemId: string;
    quantity: string;
    unitPrice: string;
    discount: string;
  }>;
}

export interface ConvertQuotationOptions {
  warehouseId: string;
  paymentMethod?: import("@/types/sales").SalesPaymentMethod;
}