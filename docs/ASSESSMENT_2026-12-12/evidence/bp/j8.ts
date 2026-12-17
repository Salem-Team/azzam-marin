// J8 Fiscal-year closing -> snapshot -> opening balances (Annex 02 TA2-FY / TA2-FYC; CR-ANNEX-02 unsigned)
// UI trace: fiscal-years pages -> createFiscalYear; fiscal-year-details.tsx:526 executeFiscalClose(fy.id, closingDate)
//           (Close button requires ack + zero blockers from fiscal-year-hub buildPreCloseChecks).
import { setDay } from "./setup";
import { check, expectThrow, info, report, blocked } from "./lib";
import { fx, customer, supplier, warehouse, item, cashbox } from "./common";
import { receiveStock, getStockQty } from "@/lib/inventory-stock-store";
import { createSalesInvoice, postSalesInvoice } from "@/lib/sales-invoices-store";
import { createDirectPurchaseInvoice, postPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { createReceiptPayment, postReceiptPayment } from "@/lib/receipts-payments-store";
import { createFiscalYear, getFiscalYearById, reopenFiscalYear, EMPTY_FISCAL_YEAR_FORM } from "@/lib/fiscal-years-store";
import { executeFiscalClose, getOpeningBalanceForYear, getFiscalCloseForYear, listFiscalOpenings } from "@/lib/fiscal-close-store";
import { buildPreCloseChecks, buildFiscalYearSummary, compareSnapshots, preCloseCounts } from "@/lib/fiscal-year-hub";

const fy = (code: string, s: string, e: string) => createFiscalYear({ ...EMPTY_FISCAL_YEAR_FORM, code, nameEn: `FY ${code}`, nameAr: `سنة ${code}`, startDate: s, endDate: e });
function rcpt(cus: string, inv: string, amount: number, cb: string, date: string) {
  return postReceiptPayment(createReceiptPayment({ type: "receipt", partyType: "customer", partyId: cus, funding: "cashbox", cashboxId: cb, bankAccountId: "", amount: String(amount), currency: "USD", documentDate: date, notes: "", salesInvoiceId: inv } as any).id);
}

setDay("2025-11-01");
fx(50, "2025-11-01");
const A = fy("FY2526", "2025-11-01", "2026-10-31");
const B = fy("FY2627", "2026-11-01", "2027-10-31");
expectThrow("overlapping fiscal year refused", () => fy("FYX", "2026-10-01", "2027-01-31"), "overlap");
expectThrow("duplicate fiscal-year code refused (AM-27)", () => fy("fy2526", "2028-11-01", "2029-10-31"), "code-taken");

setDay("2026-10-01");
const cb = cashbox("CB-J8-USD", "USD", 1000);
const C = customer("CUS-J8"); const S = supplier("SUP-J8");
const W = warehouse("WH-J8"); const I = item("ITM-J8", 10, 100);
receiveStock({ warehouseId: W.id, itemId: I.id, qty: 20, reason: "s", type: "receipt", operationId: "j8-1" });
setDay("2026-10-05");
const si = postSalesInvoice(createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-10-05", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: I.id, quantity: "5", unitPrice: "100", discount: "0" }] } as any).id);
setDay("2026-10-06");
postPurchaseInvoice(createDirectPurchaseInvoice({ supplierId: S.id, warehouseId: W.id, supplierInvoiceNumber: "J8", invoiceDate: "2026-10-06", dueDate: "2026-12-06", currency: "EGP", notes: "", paymentMethod: "credit", cashboxId: "", bankAccountId: "", lines: [{ itemId: I.id, quantity: "20", unitPrice: "500" }] } as any).id);
// state at year end 2026-10-31: cash USD 1000, AR USD 500, AP EGP 10000, stock 15 x 10 USD = 150 USD
// activity after year end, before closing:
setDay("2026-11-05");
rcpt(C.id, si.id, 100, cb.id, "2026-11-05");
receiveStock({ warehouseId: W.id, itemId: I.id, qty: 5, reason: "s", type: "receipt", operationId: "j8-2" });

setDay("2026-11-15");
const sum = buildFiscalYearSummary(getFiscalYearById(A.id)!);
const checks = buildPreCloseChecks(getFiscalYearById(A.id)!, sum);
check("pre-close checks: no blockers for open year", 0, preCloseCounts(checks).blockers);
expectThrow("closing date outside year refused", () => executeFiscalClose(A.id, "2026-11-10"), "closing-date-outside-year");
expectThrow("closing date in the future refused", () => executeFiscalClose(B.id, "2026-12-01"), "closing-date-future");
const { close, opening } = executeFiscalClose(A.id, "2026-10-31");
check("close recorded, year closed, closing date 2026-10-31", "closed/closed/2026-10-31", `${close.status}/${getFiscalYearById(A.id)!.status}/${close.closingDate}`);
check("snapshot actor stamped", true, Boolean(close.closedBy?.userId));
check("snapshot inventory as of 10-31: qty 15", 15, close.snapshot.inventory.totalQty);
check("snapshot inventory value as of 10-31: 150 USD", 150, close.snapshot.inventory.totalValueUsd);
check("snapshot cash USD as of 10-31: 1000 (100 receipt on 11-05 excluded)", 1000, close.snapshot.cash.usd, "gatherClosingSnapshot uses live finance KPIs at capture time for money; only inventory is rolled back to the closing date");
check("snapshot AR USD as of 10-31: 500", 500, close.snapshot.receivables.usd);
check("snapshot AP EGP as of 10-31: 10000", 10000, close.snapshot.payables.egp);
info("snapshot reconciliationStatus (back-dated close)", close.snapshot.reconciliationStatus);
check("opening balances created for next year FY2627, equal to snapshot", "FY2627/matched", `${opening?.fiscalYearCode}/${opening && compareSnapshots(close.snapshot, opening.balances).matched ? "matched" : "x"}`);
check("opening is verified and single", "true/1", `${opening?.verified}/${listFiscalOpenings().filter((o) => o.fiscalYearId === B.id).length}`);
expectThrow("second close of same year refused", () => executeFiscalClose(A.id, "2026-10-31"), "already-closed");
expectThrow("reopen blocked by default (DEC-TA2-FY-REOPEN)", () => reopenFiscalYear(A.id), "reopen-blocked");
// carry-forward when next year created after the close (AM-27)
setDay("2027-11-02");
const { close: closeB } = executeFiscalClose(B.id, "2027-10-31");
check("FY2627 has no opening yet for a non-existent FY2728", 0, listFiscalOpenings().filter((o) => o.sourceCloseId === closeB.id).length);
const Cfy = fy("FY2728", "2027-11-01", "2028-10-31");
check("creating FY2728 after closing FY2627 carries the opening forward", "1/FY2728", `${listFiscalOpenings().filter((o) => o.sourceCloseId === closeB.id).length}/${getOpeningBalanceForYear(Cfy.id)?.fiscalYearCode}`);
check("FY2627 closing cash USD 1100 = FY2728 opening cash", "1100/1100", `${closeB.snapshot.cash.usd}/${getOpeningBalanceForYear(Cfy.id)?.balances.cash.usd}`);
// posting into a closed year
setDay("2027-11-03");
const late = createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-10-20", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: I.id, quantity: "1", unitPrice: "100", discount: "0" }] } as any);
const lateRes = (() => { try { return postSalesInvoice(late.id).status; } catch (e: any) { return `refused ${e.code}`; } })();
blocked("posting a document dated inside a closed year", "DEC-TA2-FY-CLOSE", "soft warn / hard block / adjustment-only", lateRes, `closed FY2526 snapshot unchanged: AR ${getFiscalCloseForYear(A.id)!.snapshot.receivables.usd}`);
blocked("fiscal-year close requires approval", "DEC-TA2-APW-OPS", "per approval catalog", "executeFiscalClose has no approval gate");
report("J8");
