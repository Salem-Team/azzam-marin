// J6 Import shipment -> charges -> landed-cost allocation -> item cost -> valuation / profit
// UI trace: import-shipments shipment-form-dialog -> createImportShipment; goods-receipt-form-dialog -> createGoodsReceipt;
//           import-cost-form-dialog.tsx:346/360 upsertImportCost + submitImportCostForReview;
//           import-cost-details.tsx:755/768 submit / approveImportCostAllocation (approve button only in pending_review).
import { setDay } from "./setup";
import { check, expectThrow, info, report, blocked } from "./lib";
import { fx, supplier, warehouse, item, customer } from "./common";
import { createDirectPurchaseInvoice, postPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { createImportShipment, postImportShipmentReceipt, getImportShipmentById, setImportShipmentStatus, listImportShipments } from "@/lib/import-shipments-store";
import { createGoodsReceipt } from "@/lib/goods-receipts-store";
import { upsertImportCost, submitImportCostForReview, returnImportCostForRevision, approveImportCostAllocation, previewImportCostAllocation, getImportCostByShipmentId, importCostStatus, deleteImportCostDraft, listImportCosts } from "@/lib/import-costs-store";
import { getStockQty, listStockBalances } from "@/lib/inventory-stock-store";
import { getItemById, listItems } from "@/lib/items-store";
import { listWarehouses } from "@/lib/warehouses-store";
import { buildInventoryValueReport } from "@/lib/inventory-reports";
import { createSalesInvoice, postSalesInvoice } from "@/lib/sales-invoices-store";
import { buildSalesReport } from "@/lib/sales-reports-hub";
import { buildProfitReport } from "@/lib/profit-reports-hub";
import { buildDashboardKpis } from "@/lib/dashboard-metrics";
import { buildImportCostsHub } from "@/lib/import-costs-overview";

const r4 = (n: number | null | undefined) => (n == null ? n : Math.round(n * 10000) / 10000);
setDay("2026-11-01");
fx(50, "2026-11-01");
const S = supplier("SUP-J6");
const W = warehouse("WH-J6");
const X = item("ITM-J6-X", 10, 20);
const Y = item("ITM-J6-Y", 50, 90);
const C = customer("CUS-J6");

// purchase + shipment
setDay("2026-11-02");
const pi = postPurchaseInvoice(createDirectPurchaseInvoice({ supplierId: S.id, warehouseId: W.id, supplierInvoiceNumber: "IMP-1", invoiceDate: "2026-11-02", dueDate: "2026-12-02", currency: "USD", notes: "", paymentMethod: "credit", cashboxId: "", bankAccountId: "", lines: [{ itemId: X.id, quantity: "100", unitPrice: "10" }, { itemId: Y.id, quantity: "20", unitPrice: "50" }] } as any).id);
const sh = createImportShipment({ supplierId: S.id, purchaseOrderId: pi.purchaseOrderId, status: "in_transit", shipDate: "2026-11-02", expectedArrivalDate: "2026-11-20", actualArrivalDate: "", containerNumber: "MSKU7654321", sealNumber: "S9", vesselName: "V", billOfLading: "BL-J6", shippingCompany: "Line", loadingPort: "Shanghai", arrivalPort: "Alexandria", documentNotes: "", lines: [{ itemId: X.id, quantity: "100", unitCost: "10", weightKg: "2" }, { itemId: Y.id, quantity: "20", unitCost: "50", weightKg: "1" }] } as any);
check("shipment created in_transit, goods value 2000", "in_transit", sh.status);
expectThrow("PO-linked shipment cannot post stock directly", () => postImportShipmentReceipt(sh.id, W.id), "use-goods-receipt");
setDay("2026-11-20");
createGoodsReceipt({ purchaseOrderId: pi.purchaseOrderId, warehouseId: W.id, receiptDate: "2026-11-20", notes: "", clientRequestId: "j6-gr", lines: [{ itemId: X.id, quantity: "100" }, { itemId: Y.id, quantity: "20" }] } as any);
check("GR posts stock X 100 / Y 20", "100/20", `${getStockQty(W.id, X.id)}/${getStockQty(W.id, Y.id)}`);
check("shipment arrived after full GR", "arrived", getImportShipmentById(sh.id)!.status);
expectThrow("cancel shipment after receipt refused", () => setImportShipmentStatus(sh.id, "cancelled"));

// charges
const charges = (fxRate: string) => [
  { kind: "freight", descriptionEn: "Freight", descriptionAr: "شحن", amount: "300", allocationMethod: "value", currency: "USD" },
  { kind: "customs", descriptionEn: "Customs", descriptionAr: "جمارك", amount: "10000", allocationMethod: "quantity", currency: "EGP", fxRate },
  { kind: "insurance", descriptionEn: "Insurance", descriptionAr: "تأمين", amount: "100", allocationMethod: "weight", currency: "USD" },
];
expectThrow("EGP charge without FX refused", () => upsertImportCost({ shipmentId: sh.id, allocationMethod: "value", charges: charges("") } as any), "missing-fx");
const ic = upsertImportCost({ shipmentId: sh.id, allocationMethod: "value", charges: charges("50") } as any);
check("worksheet total charges 300 + 10000/50 + 100 = 600 USD", 600, ic.charges.reduce((s, c) => s + c.amount, 0));
const pv = previewImportCostAllocation(sh.id);
// by hand: freight by value X 150 Y 150; customs by qty X 166.6667 Y 33.3333; insurance by weight (200:20) X 90.9091 Y 9.0909
const px = pv.lines.find((l) => l.itemId === X.id)!, py = pv.lines.find((l) => l.itemId === Y.id)!;
check("preview X share 407.5758", 407.5758, r4(px.shareTotal));
check("preview Y share 192.4242", 192.4242, r4(py.shareTotal));
check("preview total allocated = charges 600", 600, r4(pv.totalAllocated));
check("preview landed unit X 10 + 4.07576 = 14.0758", 14.0758, r4(px.allocatedUnitCost));
check("preview landed unit Y 50 + 9.62121 = 59.6212", 59.6212, r4(py.allocatedUnitCost));
check("preview does not touch catalog (lastLanded null)", null, getItemById(X.id)!.lastLandedCostUsd ?? null);
expectThrow("manual method unbalanced refused", () => { upsertImportCost({ shipmentId: sh.id, allocationMethod: "manual", charges: [{ kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "300", allocationMethod: "", currency: "USD" }], manualShares: [{ itemId: X.id, amount: "100" }, { itemId: Y.id, amount: "100" }] } as any); return previewImportCostAllocation(sh.id); }, "unbalanced-manual");
upsertImportCost({ shipmentId: sh.id, allocationMethod: "value", charges: charges("50") } as any);

// review workflow
const sub = submitImportCostForReview(getImportCostByShipmentId(sh.id)!.id);
check("submitted -> pending_review", "pending_review", importCostStatus(sub));
expectThrow("return without note refused", () => returnImportCostForRevision(sub.id, " "), "note-required");
returnImportCostForRevision(sub.id, "check customs");
check("returned -> draft again (not allocated)", true, !getImportCostByShipmentId(sh.id)!.allocatedAt && !getImportCostByShipmentId(sh.id)!.submittedAt);
submitImportCostForReview(sub.id);
approveImportCostAllocation(sh.id);
const done = getImportCostByShipmentId(sh.id)!;
check("approved: allocatedAt + catalogCostAppliedAt set", true, Boolean(done.allocatedAt && done.catalogCostAppliedAt));
check("allocation record keeps totals 600/600", "600/600", `${done.allocationTotalCharges}/${done.allocationTotalAllocated}`);
check("history keeps events (created/submitted/returned/approved/catalog_applied)", true, ["submitted", "returned", "approved", "catalog_applied"].every((e) => (done.history ?? []).some((h: any) => h.type === e || h.event === e || h.kind === e)));
check("shipment lines carry allocatedUnitCost X 14.0758 / Y 59.6212", "14.0758/59.6212", `${r4(getImportShipmentById(sh.id)!.lines.find((l) => l.itemId === X.id)!.allocatedUnitCost)}/${r4(getImportShipmentById(sh.id)!.lines.find((l) => l.itemId === Y.id)!.allocatedUnitCost)}`);
check("item final cost updated: lastLandedCostUsd X 14.0758 / Y 59.6212", "14.0758/59.6212", `${r4(getItemById(X.id)!.lastLandedCostUsd)}/${r4(getItemById(Y.id)!.lastLandedCostUsd)}`);
info("catalog costUsd after landed cost (unchanged by design)", `X ${getItemById(X.id)!.costUsd} / Y ${getItemById(Y.id)!.costUsd}`);
approveImportCostAllocation(sh.id);
check("re-approve idempotent (single price-history landed entry per item)", 1, (getItemById(X.id)!.priceHistory ?? []).filter((h: any) => String(h.reasonEn).startsWith("Import landed cost")).length);
expectThrow("edit after allocation refused", () => upsertImportCost({ shipmentId: sh.id, allocationMethod: "value", charges: charges("50") } as any), "already-allocated");
expectThrow("delete allocated worksheet refused", () => deleteImportCostDraft(done.id), "already-allocated");
check("allocation creates no stock movement (X 100)", 100, getStockQty(W.id, X.id));

// effects on valuation / profit
setDay("2026-11-22");
postSalesInvoice(createSalesInvoice({ customerId: C.id, warehouseId: W.id, invoiceDate: "2026-11-22", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: X.id, quantity: "10", unitPrice: "20", discount: "0" }] } as any).id);
const sr = buildSalesReport({ from: "2026-11-01", to: "2026-11-30", currency: "USD", customerId: C.id });
check("sales report COGS uses landed 10 x 14.0758 = 140.76", 140.76, Math.round(sr.totals.cogs * 100) / 100);
const pr = buildProfitReport({ from: "2026-11-01", to: "2026-11-30", currency: "USD", customerId: C.id } as any);
check("profit hub gross profit 200 - 140.76 = 59.24", 59.24, Math.round((pr.totals as any).grossProfit * 100) / 100);
const vr = buildInventoryValueReport(listStockBalances(), listWarehouses(), listItems(), { warehouseId: W.id });
const val = vr.rows.reduce((s: number, r: any) => s + (r.valueUsd ?? 0), 0);
info("inventory value report (catalog cost): X 90x10 + Y 20x50", val);
blocked("inventory valuation reflects final landed cost (90x14.0758 + 20x59.6212 = 2459.24)", "CD-02 / DEC-TA2-COST-01", 2459.24, Math.round(val * 100) / 100, "valuation basis (last landed / WAC / FIFO) undecided");
check("valuation and COGS use the same unit cost for X (basis-independent consistency)", "same", (vr.rows.find((r: any) => r.itemId === X.id) as any)?.valueUsd / 90 === 10 && Math.abs(sr.totals.cogs / 10 - 14.0758) < 0.01 ? "COGS 14.0758 vs valuation 10" : "same", "profit modules use resolveUnitCostEstimate (landed first); inventory-reports buildInventoryValueReport, inventory-reports-hub unitValueFor, dashboard inventory-value and fiscal-close snapshot use catalog costUsd");
const k = buildDashboardKpis({ preset: "custom", start: new Date("2026-11-01T00:00:00"), end: new Date("2026-11-30T23:59:59") } as any);
check("dashboard gross profit (EGP) = 59.24 x 50 = 2962", 2962, Math.round(k.find((x) => x.id === "gross-profit")!.value as number));
const hub: any = buildImportCostsHub(listImportCosts(), listImportShipments(), { from: "2026-11-01", to: "2026-11-30" });
check("import-costs hub: charges 600, landed total 2600, uplift 30%", "600/2600/30", `${hub.totalCharges}/${hub.landedTotal}/${Math.round(hub.upliftPct)}`);
// store-level review bypass: approve a draft worksheet that was never submitted
const sh2 = createImportShipment({ supplierId: S.id, purchaseOrderId: "", status: "in_transit", shipDate: "2026-11-22", expectedArrivalDate: "2026-11-29", actualArrivalDate: "", containerNumber: "MSKU1111111", sealNumber: "S", vesselName: "V", billOfLading: "BL2", documentNotes: "", lines: [{ itemId: Y.id, quantity: "5", unitCost: "50", weightKg: "1" }] } as any);
upsertImportCost({ shipmentId: sh2.id, allocationMethod: "value", charges: [{ kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "50", allocationMethod: "value", currency: "USD" }] } as any);
const byp = (() => { try { approveImportCostAllocation(sh2.id); return "approved"; } catch (e: any) { return `refused ${e.code}`; } })();
check("[store] approving a never-submitted (draft) worksheet refused (UI shows Approve only in pending_review)", "refused", byp.startsWith("refused") ? "refused" : `${byp}; Y lastLanded now ${getItemById(Y.id)!.lastLandedCostUsd}`, "import-costs-store approveImportCostAllocation/allocateImportCosts do not check submittedAt");
report("J6");
