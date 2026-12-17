import { setDay } from "./setup";
import { check, expectThrow, info, report, tryRun } from "./lib";
import { fx, supplier, warehouse, item, cashbox, bank } from "./common";
import { createPurchaseOrder, setPurchaseOrderStatus, getPurchaseOrderById } from "@/lib/purchase-orders-store";
import { createImportShipment, postImportShipmentReceipt, getImportShipmentById } from "@/lib/import-shipments-store";
import { createGoodsReceipt, listGoodsReceipts } from "@/lib/goods-receipts-store";
import { createPurchaseInvoice, postPurchaseInvoice, voidPurchaseInvoice, getPurchaseInvoiceById } from "@/lib/purchase-invoices-store";
import { createReceiptPayment, postReceiptPayment } from "@/lib/receipts-payments-store";
import { getStockQty } from "@/lib/inventory-stock-store";
import { getSupplierById } from "@/lib/suppliers-store";
import { getCashboxById } from "@/lib/cashboxes-store";
import { getBankAccountById } from "@/lib/bank-accounts-store";
import { buildSupplierBalanceRows } from "@/lib/finance-balances";
import { buildPartyStatement, buildAgingReport } from "@/lib/financial-reports-hub";
import { buildSupplierStatement } from "@/lib/suppliers-hub";
import { buildPurchaseReport, buildPayables, buildPoFulfilment } from "@/lib/purchasing-reports-hub";
import { listApAgingRows } from "@/lib/accounts-payable";

const grIds = (poId: string) => listGoodsReceipts().filter((g) => g.purchaseOrderId === poId).map((g) => g.id);
function pay(supId: string, piId: string | undefined, amount: number, currency: "USD" | "EGP", via: { cashboxId?: string; bankAccountId?: string }, date: string) {
  // same call shape as supplier-payment-dialog.tsx submit() (create + post)
  const d = createReceiptPayment({ type: "payment", partyType: "supplier", partyId: supId, funding: via.cashboxId ? "cashbox" : "bank", cashboxId: via.cashboxId ?? "", bankAccountId: via.bankAccountId ?? "", amount: String(amount), currency, documentDate: date, notes: "", purchaseInvoiceId: piId } as any);
  return postReceiptPayment(d.id);
}

setDay("2026-11-01");
fx(50, "2026-11-01");
const S = supplier("SUP-B1");
const W = warehouse("WH-B1");
const I1 = item("ITM-B1-A", 18, 30);
const I2 = item("ITM-B1-B", 35, 60);
const cbU = cashbox("CB-B1-USD", "USD", 5000);
const bkU = bank("BK-B1-USD", "USD", 3000);
const bkE = bank("BK-B1-EGP", "EGP", 200000);

// --- PO (USD) ---
setDay("2026-11-02");
const po = createPurchaseOrder({ supplierId: S.id, warehouseId: W.id, orderDate: "2026-11-02", expectedDeliveryDate: "2026-11-20", currency: "USD", notes: "", lines: [{ itemId: I1.id, quantity: "10", unitPrice: "20" }, { itemId: I2.id, quantity: "5", unitPrice: "40" }] } as any);
check("PO created as draft", "draft", po.status);
expectThrow("GR on draft PO refused", () => createGoodsReceipt({ purchaseOrderId: po.id, warehouseId: W.id, receiptDate: "2026-11-02", notes: "", lines: [{ itemId: I1.id, quantity: "1" }] } as any), "po-not-receivable");
setPurchaseOrderStatus(po.id, "submitted");
setPurchaseOrderStatus(po.id, "approved");
check("PO approved", "approved", getPurchaseOrderById(po.id)!.status);
check("PO creates no stock", 0, getStockQty(W.id, I1.id));
check("PO creates no supplier payable", 0, getSupplierById(S.id)!.balance);

// --- Import shipment linked to PO ---
const sh = tryRun("create import shipment linked to PO", () => createImportShipment({ supplierId: S.id, purchaseOrderId: po.id, status: "in_transit", expectedArrivalDate: "2026-11-10", actualArrivalDate: "", containerNumber: "MSKU1234567", sealNumber: "S1", vesselName: "V", billOfLading: "BL1", documentNotes: "", lines: [{ itemId: I1.id, quantity: "10", unitCost: "20", weightKg: "1" }, { itemId: I2.id, quantity: "5", unitCost: "40", weightKg: "1" }] } as any));
if (sh) {
  expectThrow("direct stock post of PO-linked shipment refused (must use GR)", () => postImportShipmentReceipt(sh.id, W.id), "use-goods-receipt");
  check("shipment post refusal leaves stock 0", 0, getStockQty(W.id, I1.id));
}

// --- GR partial ---
setDay("2026-11-05");
const gr1 = createGoodsReceipt({ purchaseOrderId: po.id, warehouseId: W.id, receiptDate: "2026-11-05", notes: "partial", clientRequestId: "b1-gr1", lines: [{ itemId: I1.id, quantity: "6" }] } as any);
check("GR1 partial: stock I1 = 6", 6, getStockQty(W.id, I1.id));
check("GR1 partial: stock I2 = 0", 0, getStockQty(W.id, I2.id));
check("PO -> partially_received", "partially_received", getPurchaseOrderById(po.id)!.status);
check("PO line receivedQty I1 = 6", 6, getPurchaseOrderById(po.id)!.lines.find((l) => l.itemId === I1.id)!.receivedQty);
if (sh) { const s1 = getImportShipmentById(sh.id)!; check("shipment status stays in_transit on partial GR", "in_transit", s1.status); info("shipment stockPostedAt after partial GR", s1.stockPostedAt); }
createGoodsReceipt({ purchaseOrderId: po.id, warehouseId: W.id, receiptDate: "2026-11-05", notes: "partial", clientRequestId: "b1-gr1", lines: [{ itemId: I1.id, quantity: "6" }] } as any);
check("duplicate GR submission (same clientRequestId) does not double stock", 6, getStockQty(W.id, I1.id));
expectThrow("over-receive I1 (5 > outstanding 4) refused", () => createGoodsReceipt({ purchaseOrderId: po.id, warehouseId: W.id, receiptDate: "2026-11-06", notes: "", lines: [{ itemId: I1.id, quantity: "5" }] } as any), "over-receipt");
check("over-receive refusal leaves stock 6", 6, getStockQty(W.id, I1.id));
// PI before full receipt: invoice only received qty
expectThrow("PI for more than received qty refused", () => createPurchaseInvoice({ supplierId: S.id, purchaseOrderId: po.id, goodsReceiptIds: grIds(po.id), supplierInvoiceNumber: "X", invoiceDate: "2026-11-05", dueDate: "2026-11-30", currency: "USD", notes: "", lines: [{ itemId: I1.id, quantity: "10", unitPrice: "20" }] } as any), "qty-exceeds-received");

// --- GR rest ---
setDay("2026-11-07");
createGoodsReceipt({ purchaseOrderId: po.id, warehouseId: W.id, receiptDate: "2026-11-07", notes: "rest", clientRequestId: "b1-gr2", lines: [{ itemId: I1.id, quantity: "4" }, { itemId: I2.id, quantity: "5" }] } as any);
check("GR2: stock I1 = 10", 10, getStockQty(W.id, I1.id));
check("GR2: stock I2 = 5", 5, getStockQty(W.id, I2.id));
check("PO -> received", "received", getPurchaseOrderById(po.id)!.status);
if (sh) check("shipment -> arrived when PO fully received", "arrived", getImportShipmentById(sh.id)!.status);
expectThrow("GR on fully received PO refused (over-receipt)", () => createGoodsReceipt({ purchaseOrderId: po.id, warehouseId: W.id, receiptDate: "2026-11-07", notes: "", lines: [{ itemId: I2.id, quantity: "1" }] } as any), "over-receipt");

// --- PI (USD credit) ---
setDay("2026-11-08");
const pi = createPurchaseInvoice({ supplierId: S.id, purchaseOrderId: po.id, goodsReceiptIds: grIds(po.id), supplierInvoiceNumber: "SUPINV-1", invoiceDate: "2026-11-08", dueDate: "2026-11-30", currency: "USD", notes: "", paymentMethod: "credit", cashboxId: "", bankAccountId: "", lines: [{ itemId: I1.id, quantity: "10", unitPrice: "20" }, { itemId: I2.id, quantity: "5", unitPrice: "40" }] } as any);
check("PI draft created", "draft", pi.status);
check("draft PI no supplier balance", 0, getSupplierById(S.id)!.balance);
const piP = postPurchaseInvoice(pi.id);
check("PI posted outstanding = 400", 400, piP.outstandingAmount);
check("PI post does not change stock (I1 stays 10)", 10, getStockQty(W.id, I1.id));
postPurchaseInvoice(pi.id);
check("double-post PI idempotent: supplier.totalPurchases 400", 400, getSupplierById(S.id)!.totalPurchases);
check("supplier balance rows outstandingUsd 400", 400, buildSupplierBalanceRows().find((r) => r.supplierId === S.id)!.outstandingUsd);
expectThrow("second PI on fully-invoiced PO refused", () => createPurchaseInvoice({ supplierId: S.id, purchaseOrderId: po.id, goodsReceiptIds: grIds(po.id), supplierInvoiceNumber: "X2", invoiceDate: "2026-11-08", dueDate: "2026-11-30", currency: "USD", notes: "", lines: [{ itemId: I1.id, quantity: "1", unitPrice: "20" }] } as any), "qty-exceeds-received");
expectThrow("cancel fully received PO refused", () => setPurchaseOrderStatus(po.id, "cancelled"), "invalid-transition");

// --- Payments ---
setDay("2026-11-10");
expectThrow("payment in EGP against USD PI refused", () => pay(S.id, pi.id, 100, "EGP", { bankAccountId: bkE.id }, "2026-11-10"), "invoice-currency-mismatch");
expectThrow("USD voucher funded from EGP bank refused at post", () => pay(S.id, pi.id, 100, "USD", { bankAccountId: bkE.id }, "2026-11-10"), "currency-mismatch");
const p1 = pay(S.id, pi.id, 150, "USD", { cashboxId: cbU.id }, "2026-11-10");
check("partial cash payment posted", "posted", p1.status);
check("PI outstanding 250 after partial", 250, getPurchaseInvoiceById(pi.id)!.outstandingAmount);
check("cashbox USD 5000-150 = 4850", 4850, getCashboxById(cbU.id)!.balance);
postReceiptPayment(p1.id);
check("double-post payment idempotent (cashbox 4850)", 4850, getCashboxById(cbU.id)!.balance);
expectThrow("over-pay 300 > outstanding 250 refused", () => pay(S.id, pi.id, 300, "USD", { bankAccountId: bkU.id }, "2026-11-11"), "overpayment");
check("over-pay refusal leaves bank USD 3000", 3000, getBankAccountById(bkU.id)!.balance);
expectThrow("void PI with payments refused", () => voidPurchaseInvoice(pi.id), "has-payments");
setDay("2026-11-12");
pay(S.id, pi.id, 250, "USD", { bankAccountId: bkU.id }, "2026-11-12");
check("final bank payment: PI outstanding 0", 0, getPurchaseInvoiceById(pi.id)!.outstandingAmount);
check("bank USD 3000-250 = 2750", 2750, getBankAccountById(bkU.id)!.balance);
check("supplier.totalPayments 400", 400, getSupplierById(S.id)!.totalPayments);
check("supplier.balance 0", 0, getSupplierById(S.id)!.balance);
expectThrow("pay on fully-settled PI refused", () => pay(S.id, pi.id, 1, "USD", { cashboxId: cbU.id }, "2026-11-12"), "overpayment");
expectThrow("insufficient funds: pay more than cashbox holds (unlinked 999999)", () => pay(S.id, undefined, 999999, "USD", { cashboxId: cbU.id }, "2026-11-12"), "insufficient-funds");

// --- second currency: EGP PO for same supplier ---
setDay("2026-11-13");
const poE = createPurchaseOrder({ supplierId: S.id, warehouseId: W.id, orderDate: "2026-11-13", expectedDeliveryDate: "", currency: "EGP", notes: "", lines: [{ itemId: I1.id, quantity: "4", unitPrice: "1000" }] } as any);
setPurchaseOrderStatus(poE.id, "submitted"); setPurchaseOrderStatus(poE.id, "approved");
createGoodsReceipt({ purchaseOrderId: poE.id, warehouseId: W.id, receiptDate: "2026-11-13", notes: "", clientRequestId: "b1-gre", lines: [{ itemId: I1.id, quantity: "4" }] } as any);
check("EGP PO GR: stock I1 = 14", 14, getStockQty(W.id, I1.id));
// currency mismatch: PI currency differs from PO currency
const piMismatch = (() => { try { return createPurchaseInvoice({ supplierId: S.id, purchaseOrderId: poE.id, goodsReceiptIds: grIds(poE.id), supplierInvoiceNumber: "MIS", invoiceDate: "2026-11-13", dueDate: "2026-12-13", currency: "USD", notes: "", lines: [{ itemId: I1.id, quantity: "4", unitPrice: "1000" }] } as any); } catch (e: any) { return e; } })();
check("[store-level; UI locks currency in matched mode] PI currency (USD) different from PO currency (EGP) refused", "refused", piMismatch instanceof Error ? "refused" : `accepted as ${piMismatch.currency} draft total ${piMismatch.lines[0].quantity * piMismatch.lines[0].unitPrice}`, "createPurchaseInvoice copies values.currency without comparing to PO");
if (!(piMismatch instanceof Error)) voidPurchaseInvoice(piMismatch.id);
const piE = createPurchaseInvoice({ supplierId: S.id, purchaseOrderId: poE.id, goodsReceiptIds: grIds(poE.id), supplierInvoiceNumber: "SUPINV-E", invoiceDate: "2026-11-13", dueDate: "2026-12-13", currency: "EGP", notes: "", lines: [{ itemId: I1.id, quantity: "4", unitPrice: "1000" }] } as any);
postPurchaseInvoice(piE.id);
const rowS = buildSupplierBalanceRows().find((r) => r.supplierId === S.id)!;
check("balance rows: outstandingUsd 0", 0, rowS.outstandingUsd);
check("balance rows: outstandingEgp 4000", 4000, rowS.outstandingEgp);
check("supplier master balance is currency-safe (expect 4000 EGP only, not USD+EGP blend)", "EGP 4000 / USD 0", `blended ${getSupplierById(S.id)!.balance} (totalPurchases ${getSupplierById(S.id)!.totalPurchases})`, "suppliers-store applySupplierPurchasePosting sums amounts across currencies");
// unlinked supplier over-payment (advance) in EGP from bank
setDay("2026-11-14");
pay(S.id, undefined, 5000, "EGP", { bankAccountId: bkE.id }, "2026-11-14");
const rowS2 = buildSupplierBalanceRows().find((r) => r.supplierId === S.id)!;
check("unallocated EGP 5000 vs 4000 owed: balance row outstandingEgp 0 (FIFO)", 0, rowS2.outstandingEgp);

// --- Supplier statements ---
const stU = buildPartyStatement("supplier", S.id, "USD", { from: "2026-11-01", to: "2026-11-30" });
check("party statement USD debits 400", 400, stU.debits);
check("party statement USD credits 400", 400, stU.credits);
check("party statement USD closing 0", 0, stU.closing);
const stE = buildPartyStatement("supplier", S.id, "EGP", { from: "2026-11-01", to: "2026-11-30" });
check("party statement EGP debits 4000", 4000, stE.debits);
check("party statement EGP credits 5000", 5000, stE.credits);
check("party statement EGP closing -1000 (advance)", -1000, stE.closing);
const hub = buildSupplierStatement(S.id, { from: "2026-11-01", to: "2026-11-30" });
check("suppliers-hub statement USD closing 0", 0, hub.find((c) => c.currency === "USD")?.closing);
check("suppliers-hub statement EGP closing -1000", -1000, hub.find((c) => c.currency === "EGP")?.closing);
const stPeriod = buildPartyStatement("supplier", S.id, "USD", { from: "2026-11-11", to: "2026-11-30" });
check("statement period opening (before 11-11): 400-150 = 250", 250, stPeriod.opening);
check("statement period closing 0", 0, stPeriod.closing);
check("AP aging rows for supplier (all settled / advance)", 0, listApAgingRows("2026-11-30").filter((r) => r.supplierId === S.id).length);
check("advance shown consistently: balance rows creditSurplus/advance or statement −1000", "advance visible in balance rows", rowS2.outstandingEgp === 0 ? "balance row shows 0 (advance −1000 not represented)" : `outstanding ${rowS2.outstandingEgp}`, "finance-balances buildSupplierBalanceRows has no supplier credit-surplus field (customers have creditSurplus*)");

// --- Purchasing reports ---
const rU = buildPurchaseReport({ from: "2026-11-01", to: "2026-11-30", currency: "USD", supplierId: S.id });
check("purchase report (USD view) purchases = 400 + 4000/50 = 480", 480, rU.totals.purchases);
check("purchase report invoiceCount 2", 2, rU.totals.invoiceCount);
check("purchase report paidTotal (USD view) = 400 + 5000/50 = 500", 500, rU.paidTotal);
check("purchase report voidCount 1 (mismatch PI voided)", piMismatch instanceof Error ? 0 : 1, rU.voidCount);
const rE = buildPurchaseReport({ from: "2026-11-01", to: "2026-11-30", currency: "EGP", supplierId: S.id });
check("purchase report (EGP view) purchases = 400*50 + 4000 = 24000", 24000, rE.totals.purchases);
const pay2 = buildPayables({ currency: "USD", supplierId: S.id }, "2026-11-30");
check("payables outstanding 0", 0, pay2.outstanding);
const ful = buildPoFulfilment({ from: "2026-11-01", to: "2026-11-30", currency: "USD", supplierId: S.id }, "2026-11-30");
info("PO fulfilment summary", JSON.stringify((ful as any).totals ?? Object.keys(ful)).slice(0, 300));

// --- Negative: cancel partially received PO that has a posted PI ---
setDay("2026-11-15");
const po3 = createPurchaseOrder({ supplierId: S.id, warehouseId: W.id, orderDate: "2026-11-15", expectedDeliveryDate: "", currency: "USD", notes: "", lines: [{ itemId: I2.id, quantity: "10", unitPrice: "40" }] } as any);
setPurchaseOrderStatus(po3.id, "submitted"); setPurchaseOrderStatus(po3.id, "approved");
createGoodsReceipt({ purchaseOrderId: po3.id, warehouseId: W.id, receiptDate: "2026-11-15", notes: "", clientRequestId: "b1-gr3", lines: [{ itemId: I2.id, quantity: "4" }] } as any);
const pi3 = createPurchaseInvoice({ supplierId: S.id, purchaseOrderId: po3.id, goodsReceiptIds: grIds(po3.id), supplierInvoiceNumber: "S3", invoiceDate: "2026-11-15", dueDate: "2026-12-15", currency: "USD", notes: "", lines: [{ itemId: I2.id, quantity: "4", unitPrice: "40" }] } as any);
postPurchaseInvoice(pi3.id);
const cancelRes = (() => { try { setPurchaseOrderStatus(po3.id, "cancelled"); return "cancelled"; } catch (e: any) { return `refused ${e.code}`; } })();
check("cancel partially-received PO with posted PI + GR refused", "refused", cancelRes.startsWith("refused") ? "refused" : `allowed (PO status ${getPurchaseOrderById(po3.id)!.status}; GR stock I2 kept ${getStockQty(W.id, I2.id)}; PI ${getPurchaseInvoiceById(pi3.id)!.status} outstanding ${getPurchaseInvoiceById(pi3.id)!.outstandingAmount})`, "purchase-orders-store TRANSITIONS partially_received→cancelled; no GR/PI dependency check; UI purchase-order-details-view offers Cancel for partially_received");
expectThrow("re-post voided PI refused", () => { const v = createPurchaseInvoice({ supplierId: S.id, purchaseOrderId: po3.id, goodsReceiptIds: grIds(po3.id), supplierInvoiceNumber: "S3b", invoiceDate: "2026-11-15", dueDate: "2026-12-15", currency: "USD", notes: "", lines: [{ itemId: I2.id, quantity: "0.5", unitPrice: "40" }] } as any); return v; }, "qty-exceeds-received", "4 received, 4 invoiced");
const vpi = getPurchaseInvoiceById(pi3.id)!;
const voided = voidPurchaseInvoice(vpi.id);
expectThrow("post voided PI refused", () => postPurchaseInvoice(voided.id), "voided");
report("B1");
