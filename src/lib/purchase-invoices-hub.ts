/**
 * Purchase invoices hub — derived, frontend-local views over the purchase
 * invoice store (Annex 01 §6 / §7 / §10.4, Annex 02 TA2-APW, TA2-CFM, TA2-SAN).
 * Not a server general ledger.
 */
import { apAgingBucket, type ApAgingBucket } from "@/lib/accounts-payable";
import {
  createApprovalRequest,
  rulesRequiringApproval,
} from "@/lib/approvals-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import {
  purchaseInvoiceApprovalAllowsPost,
  resolvePurchaseInvoiceApproval,
  toEgpAmount,
  type PurchaseInvoiceApproval,
} from "@/lib/purchase-invoice-approval";
import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { getPurchaseOrderById } from "@/lib/purchase-orders-store";
import { postedPurchaseReturnsForInvoice } from "@/lib/purchase-returns-store";
import {
  getPurchaseInvoiceById,
  purchaseInvoiceOutstandingReceiveQty,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import { purchaseInvoiceEffectiveOutstanding } from "@/lib/receipts-payments-store";
import { getSupplierById } from "@/lib/suppliers-store";
import type { ApprovalRequestRecord } from "@/types/approval-workflow";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";

const EPS = 0.009;

export type PiPaymentState = "draft" | "unpaid" | "partial" | "paid" | "void";
export type PiReceiveState = "na" | "pending" | "partial" | "done";
export type { PiApprovalState, PurchaseInvoiceApproval } from "@/lib/purchase-invoice-approval";

export const PI_PAYMENT_STATES: readonly PiPaymentState[] = [
  "draft",
  "unpaid",
  "partial",
  "paid",
  "void",
];

export const PI_AGING_BUCKETS: readonly ApAgingBucket[] = [
  "not_due",
  "d1_30",
  "d31_60",
  "d61_90",
  "d90_plus",
];

function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso.slice(0, 10)}T12:00:00Z`).getTime();
  const b = new Date(`${toIso.slice(0, 10)}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Outstanding reduced by posted purchase returns (TA3-PRT-04) — not a payment. */
export function purchaseInvoiceReturnCredit(inv: PurchaseInvoiceRecord): number {
  if (inv.status !== "posted") return 0;
  return round2(postedPurchaseReturnsForInvoice(inv.id).reduce((s, r) => s + r.appliedToInvoice, 0));
}

/** Paid by payments only: total − outstanding − return credits applied. */
export function purchaseInvoicePaidAmount(inv: PurchaseInvoiceRecord): number {
  if (inv.status !== "posted") return 0;
  return round2(Math.max(0, purchaseInvoiceTotal(inv) - inv.outstandingAmount - purchaseInvoiceReturnCredit(inv)));
}

/**
 * EQ-17: what is still payable on a posted invoice — linked outstanding less its
 * FIFO share of the supplier's unlinked payments (TA-10-04-02), the figure AP
 * aging, supplier balances and the payment cap already use.
 */
function postedRemaining(inv: PurchaseInvoiceRecord): number {
  const linked = Math.max(0, inv.outstandingAmount);
  if (linked <= EPS) return 0;
  // FIFO needs the supplier's posted invoices from the store; a record the store
  // does not hold as posted has no FIFO context, so its linked figure stands.
  if (getPurchaseInvoiceById(inv.id)?.status !== "posted") return round2(linked);
  return round2(Math.min(linked, purchaseInvoiceEffectiveOutstanding(inv.id)));
}

/** Remaining payable: posted → FIFO-aware outstanding; draft → full total; void → 0. */
export function purchaseInvoiceRemaining(inv: PurchaseInvoiceRecord): number {
  if (inv.status === "void") return 0;
  if (inv.status === "draft") return purchaseInvoiceTotal(inv);
  return postedRemaining(inv);
}

export function purchaseInvoicePaymentState(
  inv: PurchaseInvoiceRecord,
): PiPaymentState {
  if (inv.status === "void") return "void";
  if (inv.status === "draft") return "draft";
  const total = purchaseInvoiceTotal(inv);
  const remaining = postedRemaining(inv);
  if (remaining <= EPS) return "paid";
  if (remaining + EPS < total) return "partial";
  return "unpaid";
}

export function purchaseInvoiceReceiveState(
  inv: PurchaseInvoiceRecord,
): PiReceiveState {
  if (inv.status === "void") return "na";
  const po = getPurchaseOrderById(inv.purchaseOrderId);
  const ordered = po?.lines.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
  if (ordered <= 1e-9) return "na";
  const remaining = purchaseInvoiceOutstandingReceiveQty(inv);
  if (remaining <= 1e-9) return "done";
  if (remaining + 1e-9 < ordered) return "partial";
  return "pending";
}

/** Ordered / received / remaining units on the backing commitment PO. */
export function purchaseInvoiceReceiveProgress(inv: PurchaseInvoiceRecord): {
  ordered: number;
  received: number;
  remaining: number;
  percent: number;
} {
  const po = getPurchaseOrderById(inv.purchaseOrderId);
  const ordered = po?.lines.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
  const remaining = inv.status === "void" ? 0 : purchaseInvoiceOutstandingReceiveQty(inv);
  const received = Math.max(0, ordered - remaining);
  return {
    ordered,
    received,
    remaining,
    percent: ordered > 0 ? Math.min(100, (received / ordered) * 100) : 0,
  };
}

/** Days past due (positive) or until due (negative); null when nothing is owed. */
export function purchaseInvoiceOverdueDays(
  inv: PurchaseInvoiceRecord,
  asOf = todayIsoDate(),
): number | null {
  if (inv.status !== "posted" || postedRemaining(inv) <= EPS) return null;
  if (!inv.dueDate) return null;
  return daysBetween(inv.dueDate, asOf);
}

export { toEgpAmount };

export function goodsReceiptsForInvoice(inv: PurchaseInvoiceRecord) {
  return listGoodsReceipts()
    .filter(
      (gr) =>
        gr.purchaseOrderId === inv.purchaseOrderId ||
        inv.goodsReceiptIds.includes(gr.id),
    )
    .sort((a, b) => b.receiptDate.localeCompare(a.receiptDate));
}

/* ─────────────────────────── Approval (TA2-APW) ─────────────────────────── */

/** TA2-APW state for an invoice; logic lives in `purchase-invoice-approval.ts` (shared with the store). */
export function purchaseInvoiceApproval(inv: PurchaseInvoiceRecord): PurchaseInvoiceApproval {
  return resolvePurchaseInvoiceApproval(inv, purchaseInvoiceTotal(inv));
}

/** Posting is allowed for drafts that need no approval or are approved (for their current value). */
export function purchaseInvoiceCanPost(inv: PurchaseInvoiceRecord): boolean {
  return purchaseInvoiceApprovalAllowsPost(inv, purchaseInvoiceTotal(inv));
}

export function submitPurchaseInvoiceForApproval(
  inv: PurchaseInvoiceRecord,
  reason: string,
): ApprovalRequestRecord {
  const approval = purchaseInvoiceApproval(inv);
  return createApprovalRequest({
    ruleId: approval.rule?.id ?? null,
    operationType: "purchase_invoice_above_threshold",
    entityType: "purchase-invoice",
    entityId: inv.id,
    originalValue: inv.number,
    proposedValue: `${purchaseInvoiceTotal(inv).toFixed(2)} ${inv.currency}`,
    reason,
    relatedTransactionId: inv.number,
    proposedNumeric: approval.amountEgp,
  });
}

/* ─────────────────────────── Dashboard ─────────────────────────── */

export interface PiTrendPoint {
  key: string;
  posted: number;
  draft: number;
}

export interface PiDueRow {
  invoice: PurchaseInvoiceRecord;
  remaining: number;
  overdueDays: number;
}

export interface PiSupplierShare {
  supplierId: string;
  nameEn: string;
  nameAr: string;
  amountEgp: number;
  count: number;
}

export interface PurchaseInvoicesDashboard {
  count: number;
  postedCount: number;
  draftCount: number;
  voidCount: number;
  /** Posted invoices in period (EGP). */
  purchasesEgp: number;
  draftValueEgp: number;
  /** Paid portion of posted invoices in period (EGP). */
  paidEgp: number;
  /** Open AP across all posted invoices as of today (EGP) — a balance, not period-bound. */
  outstandingEgp: number;
  overdueEgp: number;
  overdueCount: number;
  dueSoonCount: number;
  pendingReceiveCount: number;
  awaitingApprovalCount: number;
  fxMissingCount: number;
  trendGranularity: "day" | "month";
  trend: PiTrendPoint[];
  paymentMix: { state: PiPaymentState; count: number; amountEgp: number }[];
  aging: { bucket: ApAgingBucket; amountEgp: number; count: number }[];
  dueRows: PiDueRow[];
  topSuppliers: PiSupplierShare[];
}

function monthKey(iso: string) {
  return iso.slice(0, 7);
}

function enumerateKeys(from: string, to: string, granularity: "day" | "month") {
  const keys: string[] = [];
  if (granularity === "day") {
    const d = new Date(`${from}T12:00:00Z`);
    const end = new Date(`${to}T12:00:00Z`);
    while (d <= end && keys.length < 400) {
      keys.push(d.toISOString().slice(0, 10));
      d.setUTCDate(d.getUTCDate() + 1);
    }
    return keys;
  }
  let [y, m] = from.slice(0, 7).split("-").map(Number) as [number, number];
  const [ey, em] = to.slice(0, 7).split("-").map(Number) as [number, number];
  while ((y < ey || (y === ey && m <= em)) && keys.length < 120) {
    keys.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return keys;
}

export function buildPurchaseInvoicesDashboard(
  invoices: readonly PurchaseInvoiceRecord[],
  range: { from: string; to: string } | null,
  asOf = todayIsoDate(),
): PurchaseInvoicesDashboard {
  const inRange = (iso: string) =>
    !range || (iso.slice(0, 10) >= range.from && iso.slice(0, 10) <= range.to);
  const scoped = invoices.filter((inv) => inRange(inv.invoiceDate));

  let fxMissingCount = 0;
  const egp = (amount: number, inv: PurchaseInvoiceRecord, at = inv.invoiceDate) => {
    const v = toEgpAmount(amount, inv.currency, at);
    if (v == null) {
      fxMissingCount += 1;
      return 0;
    }
    return v;
  };

  const from = range?.from ?? scoped.map((i) => i.invoiceDate).sort()[0] ?? asOf;
  const to = range?.to ?? asOf;
  const span = daysBetween(from, to);
  const trendGranularity: "day" | "month" = span <= 62 ? "day" : "month";
  const trendMap = new Map(
    enumerateKeys(from, to, trendGranularity).map((k) => [k, { key: k, posted: 0, draft: 0 }]),
  );

  const mix = new Map<PiPaymentState, { count: number; amountEgp: number }>(
    PI_PAYMENT_STATES.map((s) => [s, { count: 0, amountEgp: 0 }]),
  );
  const suppliers = new Map<string, PiSupplierShare>();

  let purchasesEgp = 0;
  let draftValueEgp = 0;
  let paidEgp = 0;
  let postedCount = 0;
  let draftCount = 0;
  let voidCount = 0;
  let pendingReceiveCount = 0;
  let awaitingApprovalCount = 0;

  for (const inv of scoped) {
    const total = purchaseInvoiceTotal(inv);
    const totalEgp = inv.status === "void" ? 0 : egp(total, inv);
    const state = purchaseInvoicePaymentState(inv);
    const bucket = mix.get(state)!;
    bucket.count += 1;
    bucket.amountEgp += state === "void" ? 0 : totalEgp;

    const key = trendGranularity === "day" ? inv.invoiceDate.slice(0, 10) : monthKey(inv.invoiceDate);
    const point = trendMap.get(key);

    if (inv.status === "posted") {
      postedCount += 1;
      purchasesEgp += totalEgp;
      paidEgp += egp(purchaseInvoicePaidAmount(inv), inv);
      if (point) point.posted += totalEgp;
      const s = suppliers.get(inv.supplierId) ?? {
        supplierId: inv.supplierId,
        nameEn: getSupplierById(inv.supplierId)?.nameEn ?? inv.supplierId,
        nameAr: getSupplierById(inv.supplierId)?.nameAr ?? inv.supplierId,
        amountEgp: 0,
        count: 0,
      };
      s.amountEgp += totalEgp;
      s.count += 1;
      suppliers.set(inv.supplierId, s);
    } else if (inv.status === "draft") {
      draftCount += 1;
      draftValueEgp += totalEgp;
      if (point) point.draft += totalEgp;
      const approval = purchaseInvoiceApproval(inv).state;
      if (approval === "required" || approval === "pending") awaitingApprovalCount += 1;
    } else {
      voidCount += 1;
    }
    const recv = purchaseInvoiceReceiveState(inv);
    if (recv === "pending" || recv === "partial") pendingReceiveCount += 1;
  }

  // AP balance as of today — every posted invoice with remaining, regardless of period.
  const aging = new Map<ApAgingBucket, { amountEgp: number; count: number }>(
    PI_AGING_BUCKETS.map((b) => [b, { amountEgp: 0, count: 0 }]),
  );
  const dueRows: PiDueRow[] = [];
  let outstandingEgp = 0;
  let overdueEgp = 0;
  let overdueCount = 0;
  let dueSoonCount = 0;
  for (const inv of invoices) {
    if (inv.status !== "posted") continue;
    const remaining = postedRemaining(inv);
    if (remaining <= EPS) continue;
    const remainingEgp = egp(remaining, inv, asOf);
    outstandingEgp += remainingEgp;
    const b = aging.get(apAgingBucket(inv.dueDate, asOf))!;
    b.amountEgp += remainingEgp;
    b.count += 1;
    const overdueDays = daysBetween(inv.dueDate, asOf);
    if (overdueDays > 0) {
      overdueEgp += remainingEgp;
      overdueCount += 1;
    } else if (overdueDays >= -7) {
      dueSoonCount += 1;
    }
    dueRows.push({ invoice: inv, remaining, overdueDays });
  }
  dueRows.sort((a, b) => a.invoice.dueDate.localeCompare(b.invoice.dueDate));

  return {
    count: scoped.length,
    postedCount,
    draftCount,
    voidCount,
    purchasesEgp: round2(purchasesEgp),
    draftValueEgp: round2(draftValueEgp),
    paidEgp: round2(paidEgp),
    outstandingEgp: round2(outstandingEgp),
    overdueEgp: round2(overdueEgp),
    overdueCount,
    dueSoonCount,
    pendingReceiveCount,
    awaitingApprovalCount,
    fxMissingCount,
    trendGranularity,
    trend: [...trendMap.values()].map((p) => ({
      ...p,
      posted: round2(p.posted),
      draft: round2(p.draft),
    })),
    paymentMix: PI_PAYMENT_STATES.map((state) => ({
      state,
      count: mix.get(state)!.count,
      amountEgp: round2(mix.get(state)!.amountEgp),
    })),
    aging: PI_AGING_BUCKETS.map((bucket) => ({
      bucket,
      amountEgp: round2(aging.get(bucket)!.amountEgp),
      count: aging.get(bucket)!.count,
    })),
    dueRows,
    topSuppliers: [...suppliers.values()]
      .sort((a, b) => b.amountEgp - a.amountEgp)
      .slice(0, 5)
      .map((s) => ({ ...s, amountEgp: round2(s.amountEgp) })),
  };
}

/* ─────────────────────────── Process (Annex 01 §6) ─────────────────────────── */

export type PiStepId = "draft" | "approval" | "posted" | "received" | "paid";
export type PiStepState = "done" | "current" | "todo" | "skipped" | "blocked";

export interface PiProcessStep {
  id: PiStepId;
  state: PiStepState;
  date: string | null;
}

/**
 * Lifecycle: draft → (approval when a rule applies) → posted (AP) →
 * goods received (stock) → paid (treasury). Receiving can run before posting;
 * each step reflects its own source of truth.
 */
export function purchaseInvoiceProcess(inv: PurchaseInvoiceRecord): PiProcessStep[] {
  const approval = purchaseInvoiceApproval(inv);
  const recv = purchaseInvoiceReceiveState(inv);
  const pay = purchaseInvoicePaymentState(inv);
  const receipts = goodsReceiptsForInvoice(inv);
  const voided = inv.status === "void";

  const approvalStep: PiProcessStep = {
    id: "approval",
    state:
      approval.state === "not_required" && !approval.request
        ? "skipped"
        : approval.state === "approved" || (inv.status === "posted" && approval.request?.status === "approved")
          ? "done"
          : approval.state === "rejected"
            ? "blocked"
            : voided
              ? "todo"
              : "current",
    date: approval.request?.decisionAt ?? approval.request?.requestedAt ?? null,
  };

  const postedStep: PiProcessStep = {
    id: "posted",
    state: inv.status === "posted" ? "done" : voided ? "todo" : approvalStep.state === "current" || approvalStep.state === "blocked" ? "todo" : "current",
    date: inv.postedAt,
  };

  const receivedStep: PiProcessStep = {
    id: "received",
    state:
      recv === "done"
        ? "done"
        : recv === "na"
          ? "skipped"
          : recv === "partial"
            ? "current"
            : inv.status === "posted"
              ? "current"
              : "todo",
    date: receipts[0]?.receiptDate ?? null,
  };

  const paidStep: PiProcessStep = {
    id: "paid",
    state: pay === "paid" ? "done" : pay === "partial" || pay === "unpaid" ? "current" : "todo",
    date: null,
  };

  return [
    { id: "draft", state: "done", date: inv.createdAt },
    approvalStep,
    postedStep,
    receivedStep,
    paidStep,
  ];
}

export interface PurchaseInvoiceApprovalPreview {
  /** null when the USD→EGP rate for the date is missing. */
  amountEgp: number | null;
  required: boolean;
}

/** Live TA2-APW hint for an unsaved invoice total (form preview only). */
export function previewPurchaseInvoiceApproval(
  total: number,
  currency: "USD" | "EGP",
  asOf: string,
): PurchaseInvoiceApprovalPreview {
  const amountEgp = toEgpAmount(total, currency, asOf);
  if (amountEgp == null) return { amountEgp, required: false };
  const rules = rulesRequiringApproval("purchase_invoice_above_threshold", {
    proposedNumeric: amountEgp,
  });
  return { amountEgp, required: rules.length > 0 };
}
