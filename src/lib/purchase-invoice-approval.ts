/**
 * TA2-APW purchase-invoice gate (Annex 02 §8; local workflow, not server
 * enforcement — TA2-APW-04). Shared by the hub (UI state) and the store
 * (D12: posting refuses an unapproved draft). It takes the invoice total as
 * an argument so the store can use it without an import cycle.
 */
import { listApprovalRequests, rulesRequiringApproval } from "@/lib/approvals-store";
import { convertUsdToEgp } from "@/lib/exchange-rates-store";
import type { ApprovalRequestRecord, ApprovalRuleRecord } from "@/types/approval-workflow";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";

export type PiApprovalState = "not_required" | "required" | "pending" | "approved" | "rejected";

export interface PurchaseInvoiceApproval {
  state: PiApprovalState;
  rule: ApprovalRuleRecord | null;
  request: ApprovalRequestRecord | null;
  amountEgp: number | null;
  /**
   * D13: the latest request was for a different value than the invoice now
   * has, so it does not count and a new request is needed.
   */
  staleApproval: boolean;
}

export function toEgpAmount(amount: number, currency: "USD" | "EGP", asOf?: string): number | null {
  if (currency === "EGP") return amount;
  return convertUsdToEgp(amount, asOf);
}

const CENT = 0.005;

/** "150000.00 EGP" / "1,250 USD" / "150000" → amount + currency (if given). */
export function parseApprovedValue(value: string): { amount: number; currency: "USD" | "EGP" | null } | null {
  const m = value.replace(/,/g, "").match(/(-?\d+(?:\.\d+)?)\s*(USD|EGP)?/i);
  if (!m) return null;
  const amount = Number(m[1]);
  if (!Number.isFinite(amount)) return null;
  return { amount, currency: m[2] ? (m[2].toUpperCase() as "USD" | "EGP") : null };
}

/**
 * D13: a request covers the invoice only for the value it was raised for —
 * the approval record keeps the proposed value (TA2-APW-03). Any change in
 * total or currency needs a new approval. Unreadable values never cover.
 */
export function requestCoversInvoice(
  request: Pick<ApprovalRequestRecord, "proposedValue" | "proposedNumeric">,
  total: number,
  currency: "USD" | "EGP",
  amountEgp: number | null,
): boolean {
  const parsed = parseApprovedValue(request.proposedValue ?? "");
  if (parsed?.currency) return parsed.currency === currency && Math.abs(parsed.amount - total) < CENT;
  if (request.proposedNumeric != null && amountEgp != null) {
    return Math.abs(request.proposedNumeric - amountEgp) < CENT;
  }
  if (parsed) return currency === "EGP" && Math.abs(parsed.amount - total) < CENT;
  return false;
}

/**
 * Active `purchase_invoice_above_threshold` rules gate posting of a draft
 * (Annex 02 §8 example: purchase invoice above 100,000 EGP → owner approval).
 * Thresholds are in EGP; a USD invoice without a dated FX rate is treated as
 * requiring approval when any thresholded rule is active.
 */
export function resolvePurchaseInvoiceApproval(inv: PurchaseInvoiceRecord, total: number): PurchaseInvoiceApproval {
  const amountEgp = toEgpAmount(total, inv.currency, inv.invoiceDate);
  const request =
    [...listApprovalRequests()]
      .filter((r) => r.entityType === "purchase-invoice" && r.entityId === inv.id)
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))[0] ?? null;

  const rules =
    amountEgp == null
      ? rulesRequiringApproval("purchase_invoice_above_threshold", {})
      : rulesRequiringApproval("purchase_invoice_above_threshold", { proposedNumeric: amountEgp });
  const rule = [...rules].sort((a, b) => (b.threshold ?? 0) - (a.threshold ?? 0))[0] ?? null;

  if (inv.status !== "draft") {
    return {
      state: request?.status === "approved" ? "approved" : "not_required",
      rule,
      request,
      amountEgp,
      staleApproval: false,
    };
  }
  if (!rule) return { state: "not_required", rule: null, request, amountEgp, staleApproval: false };
  if (!request || request.status === "cancelled") {
    return { state: "required", rule, request, amountEgp, staleApproval: false };
  }
  if (!requestCoversInvoice(request, total, inv.currency, amountEgp)) {
    return { state: "required", rule, request, amountEgp, staleApproval: true };
  }
  if (request.status === "approved") return { state: "approved", rule, request, amountEgp, staleApproval: false };
  if (request.status === "rejected" || request.status === "returned_for_modification") {
    return { state: "rejected", rule, request, amountEgp, staleApproval: false };
  }
  return { state: "pending", rule, request, amountEgp, staleApproval: false };
}

/** Posting is allowed for drafts that need no approval or are approved for their current value. */
export function purchaseInvoiceApprovalAllowsPost(inv: PurchaseInvoiceRecord, total: number): boolean {
  if (inv.status !== "draft") return false;
  const { state } = resolvePurchaseInvoiceApproval(inv, total);
  return state === "not_required" || state === "approved";
}
