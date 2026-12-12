import { setDay } from "./setup";
import { check, expectThrow, info, report } from "./lib";
import { fx, warehouse, item, customer, supplier } from "./common";
import { receiveStock, getStockQty } from "@/lib/inventory-stock-store";
import { createSalesInvoice, postSalesInvoice, updateSalesInvoice, salesInvoiceApprovalGate, requestSalesInvoiceDiscountApproval } from "@/lib/sales-invoices-store";
import { listApprovalRules, createAnnexExampleRules, approveRequest, rejectRequest, cancelApprovalRequest, getApprovalRequestById } from "@/lib/approvals-store";
import { createPurchaseOrder, setPurchaseOrderStatus } from "@/lib/purchase-orders-store";
import { createGoodsReceipt, listGoodsReceipts } from "@/lib/goods-receipts-store";
import { createPurchaseInvoice, postPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { purchaseInvoiceApproval, purchaseInvoiceCanPost } from "@/lib/purchase-invoices-hub";
import { updateItem, getItemById } from "@/lib/items-store";

setDay("2026-11-01");
fx(50, "2026-11-01");
const W = warehouse("WH-B7"); const I = item("ITM-B7", 10, 100); const C = customer("CUS-B7"); const S = supplier("SUP-B7");
receiveStock({ warehouseId: W.id, itemId: I.id, qty: 100, reason: "s", type: "receipt", operationId: "b7-1" });
const line = (disc: string) => [{ itemId: I.id, quantity: "10", unitPrice: "100", discount: disc }];

check("empty real workspace: no approval rules", 0, listApprovalRules().length);
const s0 = postSalesInvoice(createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-01", paymentMethod: "credit", currency: "USD", notes: "", lines: line("500") } as any).id);
check("without rules a 50% discount posts (no invented rule)", "posted", s0.status);

createAnnexExampleRules();
check("annex example rules created on explicit action (3)", 3, listApprovalRules().length);
setDay("2026-11-02");
const si = createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-02", paymentMethod: "credit", currency: "USD", notes: "", lines: line("200") } as any);
check("20% discount gate = required", "required", salesInvoiceApprovalGate(si).status);
expectThrow("post without approval refused", () => postSalesInvoice(si.id), "approval-required");
check("refused post leaves stock 90", 90, getStockQty(W.id, I.id));
expectThrow("request needs reason", () => requestSalesInvoiceDiscountApproval(si.id, " "), "approval-reason-required");
const req = requestSalesInvoiceDiscountApproval(si.id, "loyal customer");
expectThrow("post while pending refused", () => postSalesInvoice(si.id), "approval-pending");
expectThrow("duplicate request while pending refused", () => requestSalesInvoiceDiscountApproval(si.id, "again"), "approval-pending");
rejectRequest(req.id, "too high");
expectThrow("post after rejection refused", () => postSalesInvoice(si.id), "approval-required");
expectThrow("approve a rejected request refused", () => approveRequest(req.id), "invalid-transition");
const req2 = requestSalesInvoiceDiscountApproval(si.id, "resubmit after rejection");
approveRequest(req2.id);
expectThrow("approve twice refused", () => approveRequest(req2.id), "invalid-transition");
expectThrow("cancel approved request refused", () => cancelApprovalRequest(req2.id), "invalid-transition");
// edit discount after approval -> new request needed
updateSalesInvoice(si.id, { customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-02", paymentMethod: "credit", currency: "USD", notes: "", lines: line("300") } as any);
expectThrow("discount raised after approval needs new approval", () => postSalesInvoice(si.id), "approval-required");
updateSalesInvoice(si.id, { customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-02", paymentMethod: "credit", currency: "USD", notes: "", lines: line("200") } as any);
const posted = postSalesInvoice(si.id);
check("approved discount posts; stock 80", "posted/80", `${posted.status}/${getStockQty(W.id, I.id)}`);
info("approval request record stamped approver", JSON.stringify({ status: getApprovalRequestById(req2.id)!.status, approver: getApprovalRequestById(req2.id)!.approverNameEn }));

// PI above 100,000 EGP
const po = createPurchaseOrder({ supplierId: S.id, warehouseId: W.id, orderDate: "2026-11-02", expectedDeliveryDate: "", currency: "USD", notes: "", lines: [{ itemId: I.id, quantity: "300", unitPrice: "10" }] } as any);
setPurchaseOrderStatus(po.id, "submitted"); setPurchaseOrderStatus(po.id, "approved");
createGoodsReceipt({ purchaseOrderId: po.id, warehouseId: W.id, receiptDate: "2026-11-02", notes: "", lines: [{ itemId: I.id, quantity: "300" }] } as any);
const pi = createPurchaseInvoice({ supplierId: S.id, purchaseOrderId: po.id, goodsReceiptIds: listGoodsReceipts().filter((g) => g.purchaseOrderId === po.id).map((g) => g.id), supplierInvoiceNumber: "B7", invoiceDate: "2026-11-02", dueDate: "2026-11-30", currency: "USD", notes: "", lines: [{ itemId: I.id, quantity: "300", unitPrice: "10" }] } as any);
check("PI 3000 USD = 150,000 EGP → approval required (UI gate)", "required", purchaseInvoiceApproval(pi).state);
check("UI canPost false", false, purchaseInvoiceCanPost(pi));
const bypass = (() => { try { return postPurchaseInvoice(pi.id).status; } catch (e: any) { return `refused ${e.code}`; } })();
check("store postPurchaseInvoice refuses unapproved PI above threshold", "refused", bypass.startsWith("refused") ? "refused" : bypass, "purchase-invoices-store postPurchaseInvoice has no approval gate (only purchase-invoices-hub purchaseInvoiceCanPost in UI); sales gate is store-enforced");

// selling price change rule (PRICE-CHG active)
info("selling-price change with active PRICE-CHG rule", "items-store/bulk-price-updates/price-lists never call rulesRequiringApproval('selling_price_change') — not gated (DEC-TA2-APW-OPS open; not invented)");
info("other operation types gated in stores", "stock_adjustment, profit_distribution, fiscal_year_close, partner_withdrawal: no store calls rulesRequiringApproval (only discount + PI threshold wired)");
report("B7");
