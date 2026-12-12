// J9 Approval workflow -> authorized action -> resulting business effects (Annex 02 TA2-APW; CR-ANNEX-02 unsigned; catalog DEC-TA2-APW-OPS)
// UI trace: sales-invoice-form-dialog / details -> requestSalesInvoiceDiscountApproval, postSalesInvoice (store gate);
//           purchase-invoice-details-view.tsx submitPurchaseInvoiceForApproval + purchaseInvoiceCanPost (UI gate);
//           approvals components -> approveRequest/rejectRequest; price-list-details.tsx:997 applyApprovedPriceChange. Adapted from prior B7.
import { setDay } from "./setup";
import { check, expectThrow, info, report, blocked } from "./lib";
import { createApprovalRule, listApprovalRequests, buildApprovalsReport, getApprovalRuleById } from "@/lib/approvals-store";
import { createDirectPurchaseInvoice, getPurchaseInvoiceById, updateDirectPurchaseInvoiceDraft } from "@/lib/purchase-invoices-store";
import { submitPurchaseInvoiceForApproval } from "@/lib/purchase-invoices-hub";
import { createPriceList, setPriceListItemPrice, savePriceListLine, applyApprovedPriceChange, getPriceListById } from "@/lib/price-lists-store";
import { getSupplierById } from "@/lib/suppliers-store";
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

// direct PI above threshold (current procurement path) — UI gate, then approved path
const dpi = createDirectPurchaseInvoice({ supplierId: S.id, warehouseId: W.id, supplierInvoiceNumber: "J9", invoiceDate: "2026-11-02", dueDate: "2026-11-30", currency: "EGP", notes: "", paymentMethod: "credit", cashboxId: "", bankAccountId: "", lines: [{ itemId: I.id, quantity: "250", unitPrice: "500" }] } as any);
check("direct PI 125,000 EGP: approval required, UI canPost false", "required/false", `${purchaseInvoiceApproval(dpi).state}/${purchaseInvoiceCanPost(dpi)}`);
const pReq = submitPurchaseInvoiceForApproval(dpi, "urgent stock");
check("PI approval pending", "pending", purchaseInvoiceApproval(getPurchaseInvoiceById(dpi.id)!).state);
const supBefore = getSupplierById(S.id)!.totalPurchases;
approveRequest(pReq.id);
check("after approval: canPost true", true, purchaseInvoiceCanPost(getPurchaseInvoiceById(dpi.id)!));
const upd = (q: string) => updateDirectPurchaseInvoiceDraft(dpi.id, { supplierId: S.id, warehouseId: W.id, supplierInvoiceNumber: "J9", invoiceDate: "2026-11-02", dueDate: "2026-11-30", currency: "EGP", notes: "", paymentMethod: "credit", cashboxId: "", bankAccountId: "", lines: [{ itemId: I.id, quantity: q, unitPrice: "500" }] } as any);
upd("1000");
check("PI raised to 500,000 EGP after approval needs a new approval (UI gate)", "required", purchaseInvoiceApproval(getPurchaseInvoiceById(dpi.id)!).state, "purchase-invoices-hub purchaseInvoiceApproval treats any approved request as approval, regardless of the amount approved (sales discount gate re-checks)");
upd("250");
postPurchaseInvoice(dpi.id);
check("approved PI posts: AP +125,000", supBefore + 125000, getSupplierById(S.id)!.totalPurchases);

// multi-step chain: add a sequence-2 discount rule
createApprovalRule({ code: "DISC-15-OWNER", operationType: "discount_above_threshold", threshold: 15, conditionNote: "x", requiredRoleId: "owner", requiredRoleEn: "Owner", requiredRoleAr: "المالك", sequence: 2, effectiveDate: "2026-11-01", status: "active" } as any);
setDay("2026-11-03");
const si3 = createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-03", paymentMethod: "credit", currency: "USD", notes: "", lines: line("200") } as any);
const r3 = requestSalesInvoiceDiscountApproval(si3.id, "two-step");
check("20% discount builds a 2-step chain", 2, (getApprovalRequestById(r3.id)!.steps ?? []).length);
approveRequest(r3.id);
check("after step 1: still pending", "pending_approval", getApprovalRequestById(r3.id)!.status);
expectThrow("post after step 1 only refused", () => postSalesInvoice(si3.id), "approval-pending");
approveRequest(r3.id);
check("after step 2: approved; post ok; stock 100-10-10+300(GR)-10 = 370", "approved/posted/370", `${getApprovalRequestById(r3.id)!.status}/${postSalesInvoice(si3.id).status}/${getStockQty(W.id, I.id)}`);

// selling price change via price list: held, then applied only after approval
const pl = createPriceList({ code: "PL-J9", nameEn: "Retail", nameAr: "تجزئة", currency: "USD", status: "active" } as any);
setPriceListItemPrice(pl.id, I.id, 100, "USD", "2026-11-01", null, { reason: "initial" } as any);
const held = savePriceListLine({ listId: pl.id, itemId: I.id, price: 120, currency: "USD", effectiveFrom: "2026-11-03", effectiveTo: null, reason: "market" });
check("price change held for approval (price stays 100)", "pending/100", `${held.kind}/${getPriceListById(pl.id)!.items.find((i) => i.itemId === I.id)!.price}`);
expectThrow("apply before approval refused", () => applyApprovedPriceChange(pl.id, (held as any).request.id), "not-approved");
approveRequest((held as any).request.id);
applyApprovedPriceChange(pl.id, (held as any).request.id);
check("approved price applied: 120", 120, getPriceListById(pl.id)!.items.find((i) => i.itemId === I.id)!.price);
const held2 = savePriceListLine({ listId: pl.id, itemId: I.id, price: 150, currency: "USD", effectiveFrom: "2026-11-04", effectiveTo: null, reason: "again" });
rejectRequest((held2 as any).request.id, "no");
expectThrow("rejected price change cannot be applied", () => applyApprovedPriceChange(pl.id, (held2 as any).request.id), "not-approved");
check("rejected change leaves price 120", 120, getPriceListById(pl.id)!.items.find((i) => i.itemId === I.id)!.price);

// approvals report agrees with requests
const rep = buildApprovalsReport(listApprovalRequests(), [...listApprovalRules()]);
info("approvals report", JSON.stringify({ total: rep.total, byGroup: rep.byGroup, activeRules: rep.activeRules }));
check("approvals report total = requests", listApprovalRequests().length, rep.total);
info("self-approval", "requester and approver are the same session user in every step above; role/segregation enforcement needs server auth (CR-AUTH-01, OUT_OF_SCOPE)");
blocked("stock adjustment / fiscal-year close / partner withdrawal / profit distribution gated by approval", "DEC-TA2-APW-OPS", "gated per finalized catalog", "no store calls rulesRequiringApproval for these operation types");
report("J9");
