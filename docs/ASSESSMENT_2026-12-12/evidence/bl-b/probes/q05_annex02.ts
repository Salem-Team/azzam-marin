// q05 — Annex 02 extras: FY close money balances as-of, opening carry-forward, PI approval gate at store, approvals SoD (bl-b, 2026-12-12).
import { setup, rcpt, directPi, tryCode } from "@/lib/test-support/finance-fixture";
import { check, info, summary } from "./hh";
import * as FY from "@/lib/fiscal-years-store";
import * as FC from "@/lib/fiscal-close-store";
import * as A from "@/lib/approvals-store";
import { createReceiptPayment, postReceiptPayment } from "@/lib/receipts-payments-store";
import { createDirectPurchaseInvoice, postPurchaseInvoice, getPurchaseInvoiceById } from "@/lib/purchase-invoices-store";

// FY close as of 2025-12-31 while all cash arrived 2026 -> cash as of close = 0 (hand)
{
  const c = setup({ cashUsd: 0 });
  FY.__resetFiscalYearsStoreForTests([]); FC.__resetFiscalCloseStoreForTests();
  const y25 = FY.createFiscalYear({ code: "FY2025", nameEn: "FY2025", nameAr: "FY2025", startDate: "2025-01-01", endDate: "2025-12-31" } as never);
  const y26 = FY.createFiscalYear({ code: "FY2026", nameEn: "FY2026", nameAr: "FY2026", startDate: "2026-01-01", endDate: "2026-12-31" } as never);
  const r = createReceiptPayment(rcpt(c, 700, { documentDate: "2026-03-01" })); postReceiptPayment(r.id);
  const res = FC.executeFiscalClose(y25.id, "2025-12-31");
  check("TA2-FY close snapshot", "inventory qty as of 2025-12-31 = 0 (stock received 2026-12)", 0, res.close.snapshot.inventory.totalQty);
  check("TA2-FY close snapshot", "cash USD as of 2025-12-31 = 0 (receipt dated 2026-03-01)", 0, res.close.snapshot.cash.usd);
  check("TA2-FY close snapshot", "back-dated close is flagged partial", "partial", res.close.snapshot.reconciliationStatus);
  check("TA2-FY opening", "opening for FY2026 created", true, !!FC.getOpeningBalanceForYear(y26.id));
  info("TA2-FY opening", "FY2026 opening cash usd (expected 0 as of 2025-12-31)", FC.getOpeningBalanceForYear(y26.id)?.balances.cash);
  check("AM-27", "duplicate FY code refused", "throw:code-taken", tryCode(() => FY.createFiscalYear({ code: "fy2025", nameEn: "x", nameAr: "x", startDate: "2030-01-01", endDate: "2030-12-31" } as never)));
  check("AM-57", "FY with impossible date 2031-13-45 refused", "throw:*", tryCode(() => FY.createFiscalYear({ code: "FYBAD", nameEn: "x", nameAr: "x", startDate: "2031-13-45", endDate: "2031-99-99" } as never)));
}

// BP-03 purchase-invoice approval threshold at store level
{
  const c = setup({ cashUsd: 0 });
  A.__resetApprovalsStoreForTests();
  A.createAnnexExampleRules();
  info("BP-03", "rules", A.listApprovalRules().map((r: any) => [r.operationType, r.thresholdAmount ?? r.threshold, r.currency, r.status]));
  const pi = createDirectPurchaseInvoice(directPi(c, { currency: "EGP", lines: [{ itemId: c.itemA, quantity: "1", unitPrice: "150000" }] }));
  const r = tryCode(() => postPurchaseInvoice(pi.id));
  check("BP-03", "150,000 EGP PI without approval is refused by the store", "throw:*", r);
  info("BP-03", "PI status after post attempt", getPurchaseInvoiceById(pi.id)?.status);
}

// AM-22 segregation of duties
{
  A.__resetApprovalsStoreForTests();
  const req = A.createApprovalRequest({ operationType: "discount_above_threshold", entityType: "sales-invoice", entityId: "si-1", originalValue: "10", proposedValue: "30", reason: "x", proposedNumeric: 30 } as never);
  let ap: any = req; let err = "";
  for (let i = 0; i < 5 && !A.isTerminalStatus(ap.status); i++) { const t = tryCode(() => { ap = A.approveRequest(req.id, "ok"); }); if (t !== "ok") { err = t; break; } }
  check("AM-22", "requester cannot approve own request", true, err.startsWith("throw:") || ap.status !== "approved");
  info("AM-22", "status/approver", [ap.status, ap.approverUserId, (req as any).requestedByUserId]);
}
summary();
