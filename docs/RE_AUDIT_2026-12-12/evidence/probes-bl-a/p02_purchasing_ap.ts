// Purchasing / AP / supplier payments probes.
import { setup, check, summary, pay, directPi, tryCode } from "./h";
import { createDirectPurchaseInvoice, postPurchaseInvoice, voidPurchaseInvoice, getPurchaseInvoiceById, purchaseInvoiceTotal, createPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { createReceiptPayment, postReceiptPayment, voidReceiptPayment, listReceiptsPayments } from "@/lib/receipts-payments-store";
import { getCashboxById, __applyCashboxMovement } from "@/lib/cashboxes-store";
import { listApAgingRows, buildSupplierDerivedStatement, postedPurchaseInvoiceOutstandingByCurrency } from "@/lib/accounts-payable";
import { buildSupplierBalanceRows } from "@/lib/finance-balances";
import { getSupplierById } from "@/lib/suppliers-store";
import { createPurchaseOrder, setPurchaseOrderStatus, getPurchaseOrderById } from "@/lib/purchase-orders-store";
import { createImportShipment } from "@/lib/import-shipments-store";
import { createBankAccount, getBankAccountById } from "@/lib/bank-accounts-store";

const cashUsd = () => getCashboxById("cb-main")!.balance;
const cashEgp = () => getCashboxById("cb-egp")!.balance;
const apOut = (sup: string) => postedPurchaseInvoiceOutstandingByCurrency(sup);
const stmtNet = (sup: string, ccy?: "USD" | "EGP") => buildSupplierDerivedStatement(sup, ccy).reduce((s, l) => s + l.debit - l.credit, 0);

// ---------- CALC-10 supplier balance after PI + partial payments ----------
{
  const c = setup({ cashUsd: 5000 });
  const pi = createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "12.5" }, { itemId: c.itemB, quantity: "4", unitPrice: "50" }] })); // 125+200 = 325
  check("CALC-10", "PI total 325", 325, purchaseInvoiceTotal(pi));
  postPurchaseInvoice(pi.id);
  check("CALC-10", "AP outstanding 325 after post", 325, apOut(c.sup).USD);
  const p1 = createReceiptPayment(pay(c, 100, { purchaseInvoiceId: pi.id })); postReceiptPayment(p1.id);
  const p2 = createReceiptPayment(pay(c, 75.25, { purchaseInvoiceId: pi.id })); postReceiptPayment(p2.id);
  check("CALC-10", "linked outstanding 149.75", 149.75, getPurchaseInvoiceById(pi.id)!.outstandingAmount);
  check("CALC-10", "AP aging 149.75", 149.75, apOut(c.sup).USD);
  check("CALC-10", "statement net 149.75", 149.75, stmtNet(c.sup, "USD"));
  check("CALC-10", "supplier master balance 149.75", 149.75, getSupplierById(c.sup)!.balance);
  check("CALC-10", "cash 5000-175.25", 4824.75, cashUsd());
  check("CALC-10", "linked overpayment refused", "throw:overpayment", tryCode(() => createReceiptPayment(pay(c, 150, { purchaseInvoiceId: pi.id }))));
  voidReceiptPayment(p1.id);
  check("CALC-10", "after void p1: AP 249.75 / cash 4924.75", [249.75, 4924.75], [apOut(c.sup).USD, cashUsd()]);
  // PI cancel (void) with payments -> refused
  check("CALC-11", "void PI with linked payment refused", "throw:has-payments", tryCode(() => voidPurchaseInvoice(pi.id)));
  voidReceiptPayment(p2.id);
  voidPurchaseInvoice(pi.id);
  check("CALC-11", "after void PI: AP 0, master balance 0, cash 5000", [0, 0, 5000], [apOut(c.sup).USD, getSupplierById(c.sup)!.balance, cashUsd()]);
}

// ---------- CALC-12 partial supplier payment on cash/bank settlement (5a754ba) ----------
{
  const c = setup({ cashUsd: 1000 });
  const pi = createDirectPurchaseInvoice(directPi(c, { paymentMethod: "cash", cashboxId: "cb-main", settlementAmount: "40", lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "10" }] })); // 100
  postPurchaseInvoice(pi.id);
  const posted = getPurchaseInvoiceById(pi.id)!;
  check("CALC-12", "cash 1000-40", 960, cashUsd());
  check("CALC-12", "linked outstanding 60", 60, posted.outstandingAmount);
  check("CALC-12", "AP aging 60", 60, apOut(c.sup).USD);
  check("CALC-12", "master balance 60", 60, getSupplierById(c.sup)!.balance);
  check("CALC-12", "statement net 60", 60, stmtNet(c.sup, "USD"));
  check("CALC-12", "settlement exceeding total refused", "throw:settlement-exceeds-total", tryCode(() => createDirectPurchaseInvoice(directPi(c, { paymentMethod: "cash", cashboxId: "cb-main", settlementAmount: "100.5", lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "10" }] }))));
  // pay remaining 60 -> 0
  const p = createReceiptPayment(pay(c, 60, { purchaseInvoiceId: pi.id })); postReceiptPayment(p.id);
  check("CALC-12", "after paying rest: AP 0, cash 900", [0, 900], [apOut(c.sup).USD, cashUsd()]);
  // void with a partial settlement AND a later linked payment
  const pi2 = createDirectPurchaseInvoice(directPi(c, { paymentMethod: "cash", cashboxId: "cb-main", settlementAmount: "40", lines: [{ itemId: c.itemB, quantity: "10", unitPrice: "10" }] }));
  postPurchaseInvoice(pi2.id);
  const p3 = createReceiptPayment(pay(c, 30, { purchaseInvoiceId: pi2.id })); postReceiptPayment(p3.id);
  const cBefore = cashUsd();
  const settleId = getPurchaseInvoiceById(pi2.id)!.settlementPaymentId!;
  const r = tryCode(() => voidPurchaseInvoice(pi2.id));
  const after = getPurchaseInvoiceById(pi2.id)!;
  const settleStatus = listReceiptsPayments().find((v) => v.id === settleId)!.status;
  check("NEW-PI-VOID", "void refused (has-payments)", "throw:has-payments", r);
  check("NEW-PI-VOID", "refused void leaves settlement payment posted (no partial side effect)", "posted", settleStatus);
  check("NEW-PI-VOID", "cash unchanged after refused void", cBefore, cashUsd());
  check("NEW-PI-VOID", "invoice outstanding unchanged (30)", 30, after.outstandingAmount);
  // bank partial
  const c2 = setup();
  const bank = createBankAccount({ code: "BNK1", nameEn: "B", nameAr: "B", bankName: "B", accountNumber: "1", currency: "EGP", status: "active", openingBalance: "10000" });
  const pib = createDirectPurchaseInvoice(directPi(c2, { currency: "EGP", paymentMethod: "bank_transfer", bankAccountId: bank.id, settlementAmount: "2500", lines: [{ itemId: c2.itemA, quantity: "10", unitPrice: "485" }] })); // 4850
  postPurchaseInvoice(pib.id);
  check("CALC-12b", "bank 10000-2500", 7500, getBankAccountById(bank.id)!.balance);
  check("CALC-12b", "AP EGP 2350", 2350, apOut(c2.sup).EGP);
}

// ---------- AM-15 unlinked supplier payment uncapped ----------
{
  const c = setup({ cashUsd: 5000 });
  const pi = createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "10" }] })); // 100
  postPurchaseInvoice(pi.id);
  const r = tryCode(() => { const p = createReceiptPayment(pay(c, 1000)); postReceiptPayment(p.id); });
  check("AM-15", "unlinked 1000 vs 100 payable: refused or recorded as advance", "throw:*", r);
  check("AM-15", "AP aging", 0, apOut(c.sup).USD);
  check("AM-15", "statement net (expected -900 only if an advance is shown explicitly)", -900, stmtNet(c.sup, "USD"));
  check("AM-15", "invoice linked outstanding still 100 (payable again)", 100, getPurchaseInvoiceById(pi.id)!.outstandingAmount);
  check("AM-15", "linked payment still accepted on 'paid' invoice", "ok", tryCode(() => { const p = createReceiptPayment(pay(c, 100, { purchaseInvoiceId: pi.id })); postReceiptPayment(p.id); }));
  check("AM-15", "supplier master balance", -1000, getSupplierById(c.sup)!.balance);
  check("AM-15", "cash 5000-1100", 3900, cashUsd());
}

// ---------- AM-35 posting rollback leaves applied flag ----------
{
  const c = setup({ cashUsd: 1000 });
  const pi = createDirectPurchaseInvoice(directPi(c, { paymentMethod: "cash", cashboxId: "cb-main", lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "10" }] }));
  // force settlement to fail after supplier purchase posting: receipts storage write fails (quota)
  const orig = localStorage.setItem.bind(localStorage);
  (localStorage as any).setItem = (k: string, v: string) => { if (k.includes("receipts-payments")) throw new Error("QuotaExceededError"); return orig(k, v); };
  const r1 = tryCode(() => postPurchaseInvoice(pi.id));
  (localStorage as any).setItem = orig;
  const s1 = getSupplierById(c.sup)!;
  check("AM-35", "first post fails", "throw:*", r1.startsWith("throw") ? "throw:*" : r1);
  check("AM-35", "after rollback: purchases 0 and invoice not in purchaseIds", [0, false], [s1.totalPurchases, s1.purchaseIds.includes(pi.id)]);
  check("AM-35", "cash unchanged after failed post", 1000, cashUsd());
  const r2 = tryCode(() => postPurchaseInvoice(pi.id));
  const s2 = getSupplierById(c.sup)!;
  check("AM-35", "retry posts", "ok", r2);
  check("AM-35", "after retry: master totalPurchases 100, balance 0 (cash PI)", [100, 0], [s2.totalPurchases, s2.balance]);
  check("AM-35", "derived AP after retry 0; cash 900", [0, 900], [apOut(c.sup).USD, cashUsd()]);
}

// ---------- AM-04 supplier master totals mix currencies ----------
{
  const c = setup();
  const a = createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemA, quantity: "1", unitPrice: "100" }] })); postPurchaseInvoice(a.id);
  const b = createDirectPurchaseInvoice(directPi(c, { currency: "EGP", lines: [{ itemId: c.itemB, quantity: "1", unitPrice: "4850" }] })); postPurchaseInvoice(b.id);
  const s = getSupplierById(c.sup)!;
  check("AM-04/sup-master", "supplier.totalPurchases is not a raw USD+EGP sum (4950)", "not-4950", s.totalPurchases === 4950 ? "4950" : String(s.totalPurchases));
  check("AM-04/sup-master", "supplier.balance", "not-4950", s.balance === 4950 ? "4950" : String(s.balance));
  const row = buildSupplierBalanceRows().find((x) => x.supplierId === c.sup)!;
  check("AM-04/sup-master", "finance-balances postedInvoicesTotal (mixed field)", "not-4950", row.postedInvoicesTotal === 4950 ? "4950" : String(row.postedInvoicesTotal));
  check("AM-04/sup-master", "finance-balances split USD/EGP correct", [100, 4850], [row.outstandingUsd, row.outstandingEgp]);
}

// ---------- AM-42 purchasing controls ----------
{
  const c = setup();
  const po = createPurchaseOrder({ supplierId: c.sup, orderDate: "2026-02-01", expectedDeliveryDate: "", currency: "USD", notes: "", lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "20" }] } as any);
  setPurchaseOrderStatus(po.id, "submitted"); setPurchaseOrderStatus(po.id, "approved");
  const r = tryCode(() => createPurchaseInvoice({ supplierId: c.sup, purchaseOrderId: po.id, goodsReceiptIds: [], supplierInvoiceNumber: "INV-1", invoiceDate: "2026-02-05", dueDate: "2026-03-05", currency: "EGP", notes: "", lines: [{ itemId: c.itemA, quantity: "5", unitPrice: "999" }] }, { requireReceived: false }));
  check("AM-42", "PI in EGP at 999 against USD PO at 20 refused", "throw:*", r.startsWith("throw") ? "throw:*" : r);
  const pi = createPurchaseInvoice({ supplierId: c.sup, purchaseOrderId: po.id, goodsReceiptIds: [], supplierInvoiceNumber: "INV-1", invoiceDate: "2026-02-05", dueDate: "2026-03-05", currency: "USD", notes: "", lines: [{ itemId: c.itemA, quantity: "5", unitPrice: "20" }] }, { requireReceived: false });
  postPurchaseInvoice(pi.id);
  check("AM-42", "cancel PO behind a posted PI refused", "throw:*", (() => { const x = tryCode(() => setPurchaseOrderStatus(po.id, "cancelled")); return x.startsWith("throw") ? "throw:*" : x; })());
  const dup = tryCode(() => createDirectPurchaseInvoice(directPi(c, { supplierInvoiceNumber: "INV-1", lines: [{ itemId: c.itemB, quantity: "1", unitPrice: "5" }] })));
  check("AM-42", "duplicate supplier invoice no. INV-1 for same supplier refused", "throw:*", dup.startsWith("throw") ? "throw:*" : dup);
  const po2 = createPurchaseOrder({ supplierId: c.sup, orderDate: "2026-02-01", expectedDeliveryDate: "", currency: "USD", notes: "", lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "20" }] } as any);
  const shp = tryCode(() => createImportShipment({ supplierId: c.sup, purchaseOrderId: po2.id, status: "draft", expectedArrivalDate: "", actualArrivalDate: "", containerNumber: "", sealNumber: "", vesselName: "", billOfLading: "", documentNotes: "", lines: [{ itemId: c.itemB, quantity: "500", unitCost: "1", weightKg: "1" }] } as any));
  check("AM-42", "shipment for PO with item not on PO / qty 500 vs 10 refused", "throw:*", shp.startsWith("throw") ? "throw:*" : shp);
}

summary();
