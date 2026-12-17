// bl-a P30: PO -> GR -> PI chain, suppliers, mixed USD/EGP (TA-06-01, TA-07, AUD-SUP).
import { setup, check, summary, pay, directPi, tryCode } from "./h";
import { createPurchaseOrder, setPurchaseOrderStatus, getPurchaseOrderById, purchaseOrderTotal, listPurchaseOrders } from "@/lib/purchase-orders-store";
import { createGoodsReceipt, reverseGoodsReceipt, goodsReceiptValue } from "@/lib/goods-receipts-store";
import { convertPurchaseOrderToInvoice, postPurchaseInvoice, voidPurchaseInvoice, getPurchaseInvoiceById, purchaseInvoiceTotal, createDirectPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { createReceiptPayment, postReceiptPayment } from "@/lib/receipts-payments-store";
import { postedPurchaseInvoiceOutstandingByCurrency, buildSupplierDerivedStatement, listApAgingRows } from "@/lib/accounts-payable";
import { listLiveSupplierPurchases, listLiveSupplierPayments } from "@/lib/suppliers/supplier-live-ledger";
import { setSupplierStatus, getSupplierById } from "@/lib/suppliers-store";
import { validateSupplierForm } from "@/lib/suppliers/supplier-validation";
import { getStockQty } from "@/lib/inventory-stock-store";
import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";

const fxRow = (rate: number, d: string, id: string) => ({ id, egpPerUsd: rate, effectiveDate: d, source: "manual" as const, notes: "", createdAt: d + "T00:00:00Z", createdByUserId: "u", createdByNameEn: "u", createdByNameAr: "u" });
const c = setup({ cashUsd: 5000, cashEgp: 100000 });
__resetExchangeRatesStoreForTests([fxRow(52, "2026-02-15", "fx-52"), fxRow(50, "2026-01-01", "fx-50")]);
const PO = (o: any) => createPurchaseOrder({ supplierId: c.sup, orderDate: "2026-02-01", expectedDeliveryDate: "", currency: "USD", notes: "", lines: [{ itemId: c.itemA, quantity: "3", unitPrice: "12.5" }, { itemId: c.itemB, quantity: "2", unitPrice: "40" }], ...o } as any);
// TA-06-01-01 numbering
const p1 = PO({}); const p2 = PO({ currency: "EGP", orderDate: "2026-02-20", lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "600" }] });
check("TA-06-01-01", "PO numbers distinct and non-empty", true, !!p1.number && !!p2.number && p1.number !== p2.number);
check("TA-06-01-08", "PO total 3x12.5 + 2x40 = 117.5", 117.5, purchaseOrderTotal(p1));
check("TA-06-01-08", "EGP PO total 6,000", 6000, purchaseOrderTotal(p2));
check("TA-06-01-04", "USD PO FX snapshot as of order date 2026-02-01 = 50", 50, p1.exchangeRateEgpPerUsd);
check("TA-06-01-04", "EGP PO FX snapshot as of 2026-02-20 = 52", 52, p2.exchangeRateEgpPerUsd);
check("TA-06-01-05", "duplicate item line refused", "throw:duplicate-line-item", tryCode(() => PO({ lines: [{ itemId: c.itemA, quantity: "1", unitPrice: "1" }, { itemId: c.itemA, quantity: "2", unitPrice: "1" }] })));
check("TA-06-01-06", "zero qty refused", "throw:invalid-quantity", tryCode(() => PO({ lines: [{ itemId: c.itemA, quantity: "0", unitPrice: "1" }] })));
check("TA-06-01-07", "negative price refused", "throw:invalid-price", tryCode(() => PO({ lines: [{ itemId: c.itemA, quantity: "1", unitPrice: "-1" }] })));
setSupplierStatus(c.sup2, "inactive" as any);
check("TA-06-01-02", "inactive supplier refused", "throw:inactive-supplier", tryCode(() => PO({ supplierId: c.sup2 })));
// status machine
setPurchaseOrderStatus(p1.id, "submitted"); setPurchaseOrderStatus(p1.id, "approved");
check("TA-06-01-09", "draft->received illegal", "throw:invalid-transition", tryCode(() => setPurchaseOrderStatus(p2.id, "received")));
const p3 = PO({}); setPurchaseOrderStatus(p3.id, "submitted"); setPurchaseOrderStatus(p3.id, "approved");
check("TA-06-01-09/AM-60", "approved->received with no goods receipt refused", "throw:*", tryCode(() => setPurchaseOrderStatus(p3.id, "received")));
// partial receipt then PI then cancel guard
const stockA0 = getStockQty(c.wh, c.itemA);
const gr = createGoodsReceipt({ purchaseOrderId: p1.id, warehouseId: c.wh, receiptDate: "2026-02-05", notes: "", lines: [{ itemId: c.itemA, quantity: "2" }] } as any);
check("TA-05-04", "GR value 2 x 12.5 = 25 (unit cost snapshot from PO)", 25, goodsReceiptValue(gr));
check("TA-05-04", "stock +2", stockA0 + 2, getStockQty(c.wh, c.itemA));
check("TA-06-01-06", "over-receipt refused (2 more of A when 1 left)", "throw:over-receipt", tryCode(() => createGoodsReceipt({ purchaseOrderId: p1.id, warehouseId: c.wh, receiptDate: "2026-02-06", notes: "", lines: [{ itemId: c.itemA, quantity: "2" }] } as any)));
check("BP-01", "cancel partially received PO refused", "throw:has-receipts", tryCode(() => setPurchaseOrderStatus(p1.id, "cancelled")));
const pi = convertPurchaseOrderToInvoice(p1.id, { supplierInvoiceNumber: "SUP-INV-9" } as any);
check("TA-06-01 chain", "PI from PO carries USD + price 12.5", ["USD", 12.5], [pi.currency, pi.lines.find((l) => l.itemId === c.itemA)?.unitPrice]);
// TA-07-04 void PI shown as received?
const dpi = createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemC, quantity: "4", unitPrice: "5" }] })); postPurchaseInvoice(dpi.id); voidPurchaseInvoice(dpi.id);
const lp = listLiveSupplierPurchases(c.sup).find((x) => x.id === dpi.id)!;
check("TA-07-04", "voided purchase invoice is not shown as 'received' purchase", "not-received", lp.status === "received" ? "received" : "not-received");
// mixed currency AP: USD PI 100, EGP PI 4,850; USD payment 30 linked; EGP payment 1,000 unlinked
const u = createDirectPurchaseInvoice(directPi(c, { invoiceDate: "2026-02-10", lines: [{ itemId: c.itemA, quantity: "4", unitPrice: "25" }] })); postPurchaseInvoice(u.id);
const e = createDirectPurchaseInvoice(directPi(c, { currency: "EGP", invoiceDate: "2026-02-11", lines: [{ itemId: c.itemB, quantity: "1", unitPrice: "4850" }] })); postPurchaseInvoice(e.id);
const pu = createReceiptPayment(pay(c, 30, { purchaseInvoiceId: u.id })); postReceiptPayment(pu.id);
const pe = createReceiptPayment(pay(c, 1000, { currency: "EGP", cashboxId: "cb-egp" })); postReceiptPayment(pe.id);
const ap = postedPurchaseInvoiceOutstandingByCurrency(c.sup);
check("TA-07-06", "AP by currency: USD 70, EGP 3,850 (unlinked EGP applied FIFO)", [70, 3850], [ap.USD, ap.EGP]);
const stUsd = buildSupplierDerivedStatement(c.sup, "USD").reduce((s, l) => s + l.debit - l.credit, 0);
const stEgp = buildSupplierDerivedStatement(c.sup, "EGP").reduce((s, l) => s + l.debit - l.credit, 0);
check("TA-07-07", "statement nets USD 70 / EGP 3,850", [70, 3850], [stUsd, stEgp]);
check("AUD-SUP-09", "EGP invoice own outstanding equals AP (one amount due)", 3850, getPurchaseInvoiceById(e.id)!.outstandingAmount);
const aging = listApAgingRows("2026-03-01").filter((r: any) => r.supplierId === c.sup);
const agingTot = (ccy: string) => aging.filter((r: any) => r.currency === ccy).reduce((s: number, r: any) => s + (r.outstandingAmount ?? 0), 0);
check("TA-07-06", "AP aging totals match AP (USD 70 / EGP 3,850)", [70, 3850], [agingTot("USD"), agingTot("EGP")]);
check("TA-07-05", "payments list has both payments", 2, listLiveSupplierPayments(c.sup).filter((p) => [pu.id, pe.id].includes(p.id)).length);
const s = getSupplierById(c.sup)!;
check("AM-04/TA-07-06", "supplier master totals not raw USD+EGP (100+4850+20 voided excluded)", "not-raw", s.totalPurchases === 4950 || s.totalPurchases === 4970 ? "raw:" + s.totalPurchases : "not-raw");
// AUD-SUP fields
const base: any = { code: "", nameEn: "X", nameAr: "", countryCode: "EG", category: "spareParts", taxId: "", phone: "+20 100 000 0000", email: "a@b.co", whatsapp: "abc", bankName: "B", accountName: "A", iban: "NOT-AN-IBAN", swift: "", status: "active", notes: "" };
const ve = validateSupplierForm(base, "en");
check("AUD-SUP-01..04", "valid name/country/phone/email accepted", [], Object.keys(ve).filter((k) => ["nameEn", "countryCode", "phone", "email"].includes(k)));
check("AUD-SUP-03/04", "bad phone + bad email rejected", ["email", "phone"], Object.keys(validateSupplierForm({ ...base, phone: "xx", email: "nope" }, "en")).filter((k) => ["phone", "email"].includes(k)).sort());
check("AUD-SUP-05", "WhatsApp 'abc' rejected", true, "whatsapp" in ve);
check("AUD-SUP-06", "IBAN 'NOT-AN-IBAN' rejected", true, "iban" in ve);
summary();
