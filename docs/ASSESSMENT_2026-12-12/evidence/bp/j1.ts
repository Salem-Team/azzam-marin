// J1 Procurement (current path: CR-PURCHASE-INVOICE-01/02 direct purchase invoice)
// direct PI (draft) -> commitment PO (auto-approved) -> post PI (AP) -> GR partial/rest (stock) -> payments -> statement/aging/reports
// UI trace: purchase-invoice-create-dialog.tsx:587 createDirectPurchaseInvoice; purchase-invoice-details-view.tsx:374/383 post/void;
//           goods-receipt-form-dialog.tsx:415 createGoodsReceipt; supplier-payment-dialog.tsx:196/209 create+post payment.
import { setDay } from "./setup";
import { check, expectThrow, info, report, blocked } from "./lib";
import { fx, supplier, warehouse, item, cashbox, bank } from "./common";
import { ACTIVE_NAV_ITEMS, ALL_NAV_ITEMS } from "@/config/navigation";
import { createDirectPurchaseInvoice, postPurchaseInvoice, voidPurchaseInvoice, getPurchaseInvoiceById, purchaseInvoiceOutstandingReceiveQty, purchaseInvoiceCanReceiveGoods } from "@/lib/purchase-invoices-store";
import { getPurchaseOrderById, setPurchaseOrderStatus, createPurchaseOrder } from "@/lib/purchase-orders-store";
import { createGoodsReceipt, listGoodsReceipts, reverseGoodsReceipt } from "@/lib/goods-receipts-store";
import { createReceiptPayment, postReceiptPayment, listReceiptsPayments } from "@/lib/receipts-payments-store";
import { getStockQty, listStockBalances } from "@/lib/inventory-stock-store";
import { getSupplierById } from "@/lib/suppliers-store";
import { getCashboxById } from "@/lib/cashboxes-store";
import { getBankAccountById } from "@/lib/bank-accounts-store";
import { buildSupplierBalanceRows } from "@/lib/finance-balances";
import { buildPartyStatement } from "@/lib/financial-reports-hub";
import { buildSupplierStatement } from "@/lib/suppliers-hub";
import { buildPurchaseReport, buildPayables } from "@/lib/purchasing-reports-hub";
import { listApAgingRows } from "@/lib/accounts-payable";
import { buildInventoryHubReport } from "@/lib/inventory-reports-hub";
import { buildInventoryValueReport } from "@/lib/inventory-reports";
import { listWarehouses } from "@/lib/warehouses-store";
import { listItems, getItemById } from "@/lib/items-store";
import { buildDashboardKpis } from "@/lib/dashboard-metrics";

const base = { supplierInvoiceNumber: "", notes: "", paymentMethod: "credit", cashboxId: "", bankAccountId: "", settlementAmount: "" };
function dpi(supId: string, whId: string, date: string, due: string, currency: "USD" | "EGP", lines: Array<[string, number, number]>, extra: Record<string, unknown> = {}) {
  return createDirectPurchaseInvoice({ ...base, supplierId: supId, warehouseId: whId, invoiceDate: date, dueDate: due, currency, lines: lines.map(([itemId, q, p]) => ({ itemId, quantity: String(q), unitPrice: String(p) })), ...extra } as any);
}
function pay(supId: string, piId: string | undefined, amount: number, currency: "USD" | "EGP", via: { cashboxId?: string; bankAccountId?: string }, date: string) {
  const d = createReceiptPayment({ type: "payment", partyType: "supplier", partyId: supId, funding: via.cashboxId ? "cashbox" : "bank", cashboxId: via.cashboxId ?? "", bankAccountId: via.bankAccountId ?? "", amount: String(amount), currency, documentDate: date, notes: "", purchaseInvoiceId: piId } as any);
  return postReceiptPayment(d.id);
}
const gr = (poId: string, whId: string, date: string, req: string, lines: Array<[string, number, number?]>) =>
  createGoodsReceipt({ purchaseOrderId: poId, warehouseId: whId, receiptDate: date, notes: "", clientRequestId: req, lines: lines.map(([itemId, q, dmg]) => ({ itemId, quantity: String(q), damagedQty: dmg ? String(dmg) : "" })) } as any);

// ---------- preconditions ----------
setDay("2026-11-01");
fx(50, "2026-11-01");
const S = supplier("SUP-J1");
const W = warehouse("WH-J1");
const A = item("ITM-J1-A", 18, 30);
const B = item("ITM-J1-B", 35, 60);
const cbU = cashbox("CB-J1-USD", "USD", 5000);
const bkU = bank("BK-J1-USD", "USD", 3000);
const bkE = bank("BK-J1-EGP", "EGP", 200000);
info("purchase request entity", "none: no store/route/type for a purchase requisition (grep 'purchase request' finds only a dashboard i18n string)");
check("PO leaf retired from active navigation (CR-PURCHASE-INVOICE-02)", false, ACTIVE_NAV_ITEMS.some((n) => n.id === "purchase-orders"));
check("PO archive route still exists", true, ALL_NAV_ITEMS.some((n) => n.id === "purchase-orders"));

// ---------- step 1: direct PI draft ----------
setDay("2026-11-02");
const d1 = dpi(S.id, W.id, "2026-11-02", "2026-11-30", "USD", [[A.id, 10, 20], [B.id, 5, 40]], { supplierInvoiceNumber: "SUP-INV-1" });
check("PI draft created (origin direct)", "draft/direct", `${d1.status}/${d1.origin}`);
const po1 = getPurchaseOrderById(d1.purchaseOrderId)!;
check("commitment PO auto-created, approved, origin direct_invoice, linked", "approved/direct_invoice/linked", `${po1.status}/${po1.origin}/${po1.linkedPurchaseInvoiceId === d1.id ? "linked" : "x"}`);
check("draft PI: no stock", 0, getStockQty(W.id, A.id));
check("draft PI: no supplier balance", 0, getSupplierById(S.id)!.balance);
check("draft PI: AP rows outstanding 0", 0, buildSupplierBalanceRows().find((r) => r.supplierId === S.id)?.outstandingUsd ?? 0);
expectThrow("direct PI with duplicate item lines refused", () => dpi(S.id, W.id, "2026-11-02", "2026-11-30", "USD", [[A.id, 1, 20], [A.id, 1, 20]]), "duplicate-line-item");
expectThrow("direct PI without warehouse refused", () => dpi(S.id, "", "2026-11-02", "2026-11-30", "USD", [[A.id, 1, 20]]), "warehouse-required");

// ---------- step 2: post PI -> AP ----------
const p1 = postPurchaseInvoice(d1.id);
check("post PI: outstanding 400 (10x20 + 5x40)", 400, p1.outstandingAmount);
check("post PI: no stock (stock only via GR)", 0, getStockQty(W.id, A.id));
check("post PI: supplier totalPurchases 400 / balance 400", "400/400", `${getSupplierById(S.id)!.totalPurchases}/${getSupplierById(S.id)!.balance}`);
postPurchaseInvoice(d1.id);
check("double post idempotent (totalPurchases 400)", 400, getSupplierById(S.id)!.totalPurchases);
check("AP balance rows outstandingUsd 400", 400, buildSupplierBalanceRows().find((r) => r.supplierId === S.id)!.outstandingUsd);
check("receivable qty outstanding 15", 15, purchaseInvoiceOutstandingReceiveQty(getPurchaseInvoiceById(d1.id)!));

// ---------- step 3: goods receipt partial / rest ----------
setDay("2026-11-05");
gr(p1.purchaseOrderId, W.id, "2026-11-05", "j1-gr1", [[A.id, 6]]);
check("GR1: stock A 6, B 0", "6/0", `${getStockQty(W.id, A.id)}/${getStockQty(W.id, B.id)}`);
check("GR1: PO partially_received", "partially_received", getPurchaseOrderById(p1.purchaseOrderId)!.status);
check("GR1: PI receivable qty 9", 9, purchaseInvoiceOutstandingReceiveQty(getPurchaseInvoiceById(d1.id)!));
gr(p1.purchaseOrderId, W.id, "2026-11-05", "j1-gr1", [[A.id, 6]]);
check("duplicate GR submission ignored (A 6)", 6, getStockQty(W.id, A.id));
expectThrow("over-receipt A 5 > outstanding 4 refused", () => gr(p1.purchaseOrderId, W.id, "2026-11-06", "j1-grx", [[A.id, 5]]), "over-receipt");
setDay("2026-11-07");
gr(p1.purchaseOrderId, W.id, "2026-11-07", "j1-gr2", [[A.id, 4], [B.id, 5]]);
check("GR2: stock A 10 / B 5", "10/5", `${getStockQty(W.id, A.id)}/${getStockQty(W.id, B.id)}`);
check("GR2: PO received; PI cannot receive more", "received/false", `${getPurchaseOrderById(p1.purchaseOrderId)!.status}/${purchaseInvoiceCanReceiveGoods(getPurchaseInvoiceById(d1.id)!)}`);
info("item catalog cost after receipt at 20/40 (cost basis CD-02 open)", `A ${getItemById(A.id)!.costUsd} / B ${getItemById(B.id)!.costUsd}`);

// ---------- step 4: payments ----------
setDay("2026-11-10");
expectThrow("EGP payment on USD PI refused", () => pay(S.id, d1.id, 100, "EGP", { bankAccountId: bkE.id }, "2026-11-10"), "invoice-currency-mismatch");
pay(S.id, d1.id, 150, "USD", { cashboxId: cbU.id }, "2026-11-10");
check("partial payment: PI outstanding 250, cashbox 4850", "250/4850", `${getPurchaseInvoiceById(d1.id)!.outstandingAmount}/${getCashboxById(cbU.id)!.balance}`);
expectThrow("over-payment 300 > 250 refused", () => pay(S.id, d1.id, 300, "USD", { bankAccountId: bkU.id }, "2026-11-10"), "overpayment");
expectThrow("void PI with payments refused", () => voidPurchaseInvoice(d1.id), "has-payments");
setDay("2026-11-12");
pay(S.id, d1.id, 250, "USD", { bankAccountId: bkU.id }, "2026-11-12");
check("final payment: PI outstanding 0, bank 2750", "0/2750", `${getPurchaseInvoiceById(d1.id)!.outstandingAmount}/${getBankAccountById(bkU.id)!.balance}`);
check("supplier totalPayments 400 / balance 0", "400/0", `${getSupplierById(S.id)!.totalPayments}/${getSupplierById(S.id)!.balance}`);

// ---------- step 5: cash-settled direct PI ----------
setDay("2026-11-13");
const dc = dpi(S.id, W.id, "2026-11-13", "2026-11-13", "USD", [[A.id, 5, 20]], { paymentMethod: "cash", cashboxId: cbU.id });
const pc = postPurchaseInvoice(dc.id);
check("cash PI: settlement voucher posted, outstanding 0", "posted/0", `${pc.settlementPaymentId ? listReceiptsPayments().find((v) => v.id === pc.settlementPaymentId)!.status : "none"}/${pc.outstandingAmount}`);
check("cash PI: cashbox 4850-100 = 4750", 4750, getCashboxById(cbU.id)!.balance);
check("cash PI: supplier balance 0 (purchases 500, payments 500)", "500/500/0", `${getSupplierById(S.id)!.totalPurchases}/${getSupplierById(S.id)!.totalPayments}/${getSupplierById(S.id)!.balance}`);
const cbSmall = cashbox("CB-J1-SMALL", "USD", 50);
const dInsuf = dpi(S.id, W.id, "2026-11-13", "2026-11-13", "USD", [[A.id, 5, 20]], { paymentMethod: "cash", cashboxId: cbSmall.id });
expectThrow("cash PI 100 from cashbox holding 50 refused", () => postPurchaseInvoice(dInsuf.id), "insufficient-funds");
check("refused cash PI: stays draft, cashbox 50, supplier purchases 500, no orphan voucher", "draft/50/500/0", `${getPurchaseInvoiceById(dInsuf.id)!.status}/${getCashboxById(cbSmall.id)!.balance}/${getSupplierById(S.id)!.totalPurchases}/${listReceiptsPayments().filter((v) => v.purchaseInvoiceId === dInsuf.id).length}`);
voidPurchaseInvoice(dInsuf.id);
gr(pc.purchaseOrderId, W.id, "2026-11-13", "j1-gr-c", [[A.id, 5]]);
check("cash PI receipt: A 15", 15, getStockQty(W.id, A.id));

// ---------- step 6: second currency (EGP) + supplier advance ----------
setDay("2026-11-14");
const de = postPurchaseInvoice(dpi(S.id, W.id, "2026-11-14", "2026-12-14", "EGP", [[B.id, 4, 1000]]).id);
check("EGP PI posted outstanding 4000", 4000, de.outstandingAmount);
const rowE = buildSupplierBalanceRows().find((r) => r.supplierId === S.id)!;
check("balance rows: USD 0 / EGP 4000", "0/4000", `${rowE.outstandingUsd}/${rowE.outstandingEgp}`);
check("supplier master balance currency-safe (EGP 4000 only, no USD+EGP blend)", "not blended", getSupplierById(S.id)!.totalPurchases === 4500 ? `blended totalPurchases ${getSupplierById(S.id)!.totalPurchases} (500 USD + 4000 EGP)` : "not blended", "suppliers-store applySupplierPurchasePosting sums amounts across currencies");
setDay("2026-11-15");
pay(S.id, undefined, 5000, "EGP", { bankAccountId: bkE.id }, "2026-11-15");
const rowAdv = buildSupplierBalanceRows().find((r) => r.supplierId === S.id)!;
check("unlinked EGP 5000 vs 4000 owed: balance row outstanding 0", 0, rowAdv.outstandingEgp);
blocked("supplier advance 1000 EGP visible on balance rows", "CD-03", "advance visible", (rowAdv as any).creditSurplusEgp > 0 || (rowAdv as any).advanceEgp > 0 ? "advance visible" : "not represented (row shows 0; statement shows -1000)", "finance-balances buildSupplierBalanceRows has no supplier credit-surplus field");

// ---------- step 7: statements / aging / reports ----------
const stU = buildPartyStatement("supplier", S.id, "USD", { from: "2026-11-01", to: "2026-11-30" });
check("statement USD debits 500 / credits 500 / closing 0", "500/500/0", `${stU.debits}/${stU.credits}/${stU.closing}`);
const stE = buildPartyStatement("supplier", S.id, "EGP", { from: "2026-11-01", to: "2026-11-30" });
check("statement EGP debits 4000 / credits 5000 / closing -1000", "4000/5000/-1000", `${stE.debits}/${stE.credits}/${stE.closing}`);
const hub = buildSupplierStatement(S.id, { from: "2026-11-01", to: "2026-11-30" });
check("suppliers-hub statement agrees (USD 0 / EGP -1000)", "0/-1000", `${hub.find((c) => c.currency === "USD")?.closing}/${hub.find((c) => c.currency === "EGP")?.closing}`);
const stP = buildPartyStatement("supplier", S.id, "USD", { from: "2026-11-11", to: "2026-11-30" });
check("statement period opening (to 11-10): 400-150 = 250", 250, stP.opening);
check("AP aging: no open rows for supplier", 0, listApAgingRows("2026-11-30").filter((r) => r.supplierId === S.id).length);
check("payables report USD outstanding 0", 0, buildPayables({ currency: "USD", supplierId: S.id }, "2026-11-30").outstanding);
const rU = buildPurchaseReport({ from: "2026-11-01", to: "2026-11-30", currency: "USD", supplierId: S.id });
check("purchase report USD view: purchases 500 + 4000/50 = 580", 580, rU.totals.purchases);
check("purchase report invoiceCount 3 (void excluded)", 3, rU.totals.invoiceCount);
check("purchase report paid (USD view) 500 + 5000/50 = 600", 600, rU.paidTotal);
check("purchase report voidCount 1", 1, rU.voidCount);
const inv = buildInventoryHubReport({ from: "2026-11-01", to: "2026-11-30", currency: "USD", warehouseId: W.id });
check("inventory hub: A in 15, B in 5", "15/5", `${inv.items.find((i) => i.itemId === A.id)?.inQty}/${inv.items.find((i) => i.itemId === B.id)?.inQty}`);
const vr = buildInventoryValueReport(listStockBalances(), listWarehouses(), listItems(), { warehouseId: W.id });
check("inventory value (catalog cost) A 15x18 + B 5x35 = 445", 445, vr.rows.reduce((s: number, r: any) => s + (r.valueUsd ?? 0), 0));

// ---------- failure / cancellation paths ----------
setDay("2026-11-16");
// (a) void a posted, unpaid PI whose goods were already received
const dv = postPurchaseInvoice(dpi(S.id, W.id, "2026-11-16", "2026-12-16", "USD", [[B.id, 3, 40]]).id);
gr(dv.purchaseOrderId, W.id, "2026-11-16", "j1-gr-v", [[B.id, 3]]);
check("pre-void: B 8, supplier USD outstanding 120", "8/120", `${getStockQty(W.id, B.id)}/${buildSupplierBalanceRows().find((r) => r.supplierId === S.id)!.outstandingUsd}`);
const voidRes = (() => { try { voidPurchaseInvoice(dv.id); return "voided"; } catch (e: any) { return `refused ${e.code}`; } })();
const poV = getPurchaseOrderById(dv.purchaseOrderId)!;
check("void of PI whose goods were received: refused, or GR reversed with it (no stock without payable)", "consistent", voidRes.startsWith("refused") ? "consistent" : (getStockQty(W.id, B.id) === 5 ? "consistent" : `voided; stock B stays ${getStockQty(W.id, B.id)}, AP USD ${buildSupplierBalanceRows().find((r) => r.supplierId === S.id)!.outstandingUsd}, commitment PO ${poV.status}`), "voidPurchaseInvoice has no GR check; UI shows Void when no payments (purchase-invoice-details-view.tsx:537)");
// (b) GR reversal after posting
setDay("2026-11-17");
const dr = postPurchaseInvoice(dpi(S.id, W.id, "2026-11-17", "2026-12-17", "USD", [[A.id, 2, 20]]).id);
const grR = gr(dr.purchaseOrderId, W.id, "2026-11-17", "j1-gr-r", [[A.id, 2]]);
const aBefore = getStockQty(W.id, A.id);
expectThrow("GR reversal without reason refused", () => reverseGoodsReceipt(grR.id, " "), "reason-required");
reverseGoodsReceipt(grR.id, "wrong delivery");
check("GR reversal: stock A -2, PI receivable qty back to 2", `${aBefore - 2}/2`, `${getStockQty(W.id, A.id)}/${purchaseInvoiceOutstandingReceiveQty(getPurchaseInvoiceById(dr.id)!)}`);
expectThrow("reverse already-reversed GR refused", () => reverseGoodsReceipt(grR.id, "again"), "reversed");
// (c) damaged qty on receipt
const dd = postPurchaseInvoice(dpi(S.id, W.id, "2026-11-17", "2026-12-17", "USD", [[B.id, 4, 40]]).id);
const bPre = getStockQty(W.id, B.id);
gr(dd.purchaseOrderId, W.id, "2026-11-17", "j1-gr-d", [[B.id, 3, 1]]);
check("GR with 1 damaged of 4: stock +3 only", bPre + 3, getStockQty(W.id, B.id));
info("damaged unit: PO line received/outstanding after GR(3 + 1 damaged)", `PI receivable qty ${purchaseInvoiceOutstandingReceiveQty(getPurchaseInvoiceById(dd.id)!)}; supplier still billed 160 (no claim/debit-note path; supplier returns are CR-PURCHASE-RETURN-01)`);
// (d) legacy manual PO cancel guard (Phase-1 fix)
const lpo = createPurchaseOrder({ supplierId: S.id, warehouseId: W.id, orderDate: "2026-11-17", expectedDeliveryDate: "", currency: "USD", notes: "", lines: [{ itemId: A.id, quantity: "10", unitPrice: "20" }] } as any);
setPurchaseOrderStatus(lpo.id, "submitted"); setPurchaseOrderStatus(lpo.id, "approved");
gr(lpo.id, W.id, "2026-11-17", "j1-gr-l", [[A.id, 4]]);
const lc = (() => { try { setPurchaseOrderStatus(lpo.id, "cancelled"); return "cancelled"; } catch (e: any) { return `refused ${e.code}`; } })();
check("legacy PO with posted GR: cancel refused", "refused", lc.startsWith("refused") ? "refused" : lc);
// dashboard cross-check
const k = buildDashboardKpis({ preset: "custom", start: new Date("2026-11-01T00:00:00"), end: new Date("2026-11-30T23:59:59") } as any);
const myValUsd = buildInventoryValueReport(listStockBalances(), listWarehouses(), listItems()).rows.reduce((s: number, r: any) => s + (r.valueUsd ?? 0), 0);
info("dashboard inventory-value (EGP) vs value report x50 (includes seed items if any)", `${k.find((x) => x.id === "inventory-value")?.value} vs ${myValUsd * 50}`);
report("J1");
