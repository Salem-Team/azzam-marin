/**
 * Display-only allocation state for receipts/payments.
 * Does not mutate AP/AR — FIFO remains in aging selectors.
 */

export type VoucherAllocationKind =
  | "draft"
  | "invoice-linked"
  | "no-invoice-link"
  | "void";

export interface VoucherAllocationDisplay {
  kind: VoucherAllocationKind;
  /** Linked document id when kind is invoice-linked. */
  linkedDocumentId: string | null;
  /** Whether FIFO aging selectors may still consume this posted unlinked voucher. */
  fifoMayApply: boolean;
}

export function resolveVoucherAllocationDisplay(input: {
  status: string;
  type: "receipt" | "payment";
  salesInvoiceId?: string | null;
  purchaseInvoiceId?: string | null;
}): VoucherAllocationDisplay {
  if (input.status === "void") {
    return { kind: "void", linkedDocumentId: null, fifoMayApply: false };
  }
  if (input.status !== "posted") {
    return { kind: "draft", linkedDocumentId: null, fifoMayApply: false };
  }
  if (input.type === "payment") {
    const id = input.purchaseInvoiceId?.trim() || null;
    if (id) {
      return {
        kind: "invoice-linked",
        linkedDocumentId: id,
        fifoMayApply: false,
      };
    }
    return {
      kind: "no-invoice-link",
      linkedDocumentId: null,
      fifoMayApply: true,
    };
  }
  const sid = input.salesInvoiceId?.trim() || null;
  if (sid) {
    return {
      kind: "invoice-linked",
      linkedDocumentId: sid,
      fifoMayApply: false,
    };
  }
  return {
    kind: "no-invoice-link",
    linkedDocumentId: null,
    fifoMayApply: true,
  };
}
