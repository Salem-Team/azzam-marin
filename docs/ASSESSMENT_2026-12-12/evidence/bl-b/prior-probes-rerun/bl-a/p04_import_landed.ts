// Import / landed cost / AM-14 / AM-33 / AM-43 / AM-60 probes.
import { setup, check, summary, inv, line, tryCode } from "./h";
import { createImportShipment, updateImportShipment, getImportShipmentById } from "@/lib/import-shipments-store";
import { upsertImportCost, previewImportCostAllocation, approveImportCostAllocation, submitImportCostForReview, computeImportCostAllocation, IMPORT_COST_CHARGE_KINDS, getImportCostByShipmentId } from "@/lib/import-costs-store";
import { getItemById } from "@/lib/items-store";
import { createSalesInvoice, postSalesInvoice } from "@/lib/sales-invoices-store";
import { buildProfitReport } from "@/lib/profit-reports-hub";
import { buildInventoryHubReport } from "@/lib/inventory-reports-hub";
import { createPurchaseOrder, setPurchaseOrderStatus, getPurchaseOrderById } from "@/lib/purchase-orders-store";
import { createPriceList, setPriceListItemPrice } from "@/lib/price-lists-store";
import { createAutoRepriceRule, applyAutoReprice } from "@/lib/automatic-repricing-store";
import { listPriceHistory } from "@/lib/price-history-store";

function shipForm(c: any, lines: Array<[string, number, number, number]>, extra: Record<string, unknown> = {}) {
  return { supplierId: c.sup, purchaseOrderId: "", status: "in_transit", shipDate: "2026-02-01", expectedArrivalDate: "2026-02-20", actualArrivalDate: "", containerNumber: "C1", sealNumber: "", vesselName: "", billOfLading: "", documentNotes: "", lines: lines.map(([itemId, q, u, w]) => ({ itemId, quantity: String(q), unitCost: String(u), weightKg: String(w) })), ...extra } as any;
}
function charge(kind: string, amount: number, o: Record<string, unknown> = {}) {
  return { kind, descriptionEn: kind, descriptionAr: kind, amount: String(amount), ...o } as any;
}

// ---------- AM-14a EGP charge converts ----------
{
  const c = setup();
  const s = createImportShipment(shipForm(c, [[c.itemA, 10, 50, 1]])); // goods 500 USD
  upsertImportCost({ shipmentId: s.id, allocationMethod: "value", charges: [charge("customs", 4850, { currency: "EGP", fxRate: "48.5" })] });
  const pv = previewImportCostAllocation(s.id);
  check("AM-14", "EGP 4850 @48.5 charge -> 100 USD; landed unit 50+10 = 60", 60, pv.lines[0]!.allocatedUnitCost);
  check("AM-14", "EGP charge without FX refused", "throw:missing-fx", tryCode(() => upsertImportCost({ shipmentId: s.id, allocationMethod: "value", charges: [charge("customs", 4850, { currency: "EGP" })] })));
}

// ---------- AM-14b manual allocation honoured / mixed methods ----------
{
  const c = setup();
  const s = createImportShipment(shipForm(c, [[c.itemA, 1, 100, 1], [c.itemB, 1, 100, 1], [c.itemC, 1, 100, 1]]));
  // document manual, all charges unset -> manual 70/10/10 must be honoured
  upsertImportCost({ shipmentId: s.id, allocationMethod: "manual", charges: [charge("freight", 90)], manualShares: [{ itemId: c.itemA, amount: "70" }, { itemId: c.itemB, amount: "10" }, { itemId: c.itemC, amount: "10" }] });
  const pv = previewImportCostAllocation(s.id);
  check("AM-14", "document-manual 70/10/10 honoured", [70, 10, 10], pv.lines.map((l) => Math.round(l.shareTotal * 100) / 100));
  // document manual but one charge carries a stale per-charge method (UI keeps c.method when switching document method to manual)
  upsertImportCost({ shipmentId: s.id, allocationMethod: "manual", charges: [charge("freight", 60), charge("customs", 30, { allocationMethod: "quantity" })], manualShares: [{ itemId: c.itemA, amount: "70" }, { itemId: c.itemB, amount: "10" }, { itemId: c.itemC, amount: "10" }] });
  const pv2 = previewImportCostAllocation(s.id);
  check("AM-14", "manual + one stale per-charge method: manual shares still honoured (or refused)", [70, 10, 10], pv2.lines.map((l) => Math.round(l.shareTotal * 100) / 100));
  // per-charge 'manual' under a value document
  const p3 = computeImportCostAllocation(s, { charges: [{ id: "x", amount: 90, allocationMethod: "manual" }], allocationMethod: "value", manualShares: [{ itemId: c.itemA, amount: 70 }, { itemId: c.itemB, amount: 10 }, { itemId: c.itemC, amount: 10 }] });
  check("AM-14", "per-charge manual under value document silently computed by value", [70, 10, 10], p3.lines.map((l) => Math.round(l.shareTotal * 100) / 100));
}

// ---------- AM-14c shipment line currency ----------
{
  const c = setup();
  const po = createPurchaseOrder({ supplierId: c.sup, orderDate: "2026-02-01", expectedDeliveryDate: "", currency: "EGP", notes: "", lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "485" }] } as any);
  setPurchaseOrderStatus(po.id, "submitted"); setPurchaseOrderStatus(po.id, "approved");
  const s = createImportShipment(shipForm(c, [[c.itemA, 10, 485, 1]], { purchaseOrderId: po.id }));
  upsertImportCost({ shipmentId: s.id, allocationMethod: "value", charges: [charge("freight", 100)] });
  const pv = previewImportCostAllocation(s.id);
  check("AM-14", "EGP-PO shipment line (485 EGP = 10 USD) + 10 USD/unit charge -> landed 20 USD", 20, pv.lines[0]!.allocatedUnitCost);
  check("AM-14", "shipment line has a currency field", true, "currency" in (getImportShipmentById(s.id)!.lines[0] as any));
}

// ---------- AM-43 admin charge type, multiple per type ----------
{
  const c = setup();
  check("AM-43", "admin charge kind present", true, IMPORT_COST_CHARGE_KINDS.includes("admin" as any));
  const s = createImportShipment(shipForm(c, [[c.itemA, 10, 50, 1]]));
  const rec = upsertImportCost({ shipmentId: s.id, allocationMethod: "value", charges: [charge("admin", 30), charge("admin", 20), charge("customs", 50)] });
  check("AM-43", "two admin amounts kept", 2, rec.charges.filter((x) => x.kind === "admin").length);
  check("AM-43", "total 100", 100, previewImportCostAllocation(s.id).totalCharges);
}

// ---------- AM-33 landed cost basis ----------
{
  const c = setup();
  const s = createImportShipment(shipForm(c, [[c.itemA, 10, 10, 1]])); // goods 10/unit, item cost 10
  // sale first, at 100, before landed cost
  const si = createSalesInvoice(inv(c, { invoiceDate: "2026-02-10", lines: [line(c.itemA, 1, 100)] }));
  postSalesInvoice(si.id);
  const before = buildProfitReport({ from: "2026-02-01", to: "2026-02-28", currency: "USD" }).totals as any;
  upsertImportCost({ shipmentId: s.id, allocationMethod: "value", charges: [charge("freight", 100)] }); // +10/unit -> landed 20
  approveImportCostAllocation(s.id);
  const item = getItemById(c.itemA)! as any;
  check("AM-33", "landed cost recorded 20", 20, item.lastLandedCostUsd);
  check("AM-33", "catalog costUsd (valuation basis) updated to 20 or one basis", 20, item.costUsd);
  const after = buildProfitReport({ from: "2026-02-01", to: "2026-02-28", currency: "USD" }).totals as any;
  check("AM-33", "past sale profit unchanged after a later allocation", before.grossProfit, after.grossProfit);
  console.log("INFO AM-33 profit before/after:", before.grossProfit, after.grossProfit);
  check("AM-33", "sales line stores unit cost", true, "unitCost" in (si.lines[0] as any) || "costUsd" in (si.lines[0] as any));
}

// ---------- AM-60 items ----------
{
  const c = setup();
  const s = createImportShipment(shipForm(c, [[c.itemA, 10, 10, 1], [c.itemB, 10, 10, 1]]));
  upsertImportCost({ shipmentId: s.id, allocationMethod: "value", charges: [charge("freight", 100)] });
  approveImportCostAllocation(s.id);
  const r = tryCode(() => updateImportShipment(s.id, shipForm(c, [[c.itemA, 20, 10, 1], [c.itemC, 5, 10, 1]])));
  check("AM-60", "shipment lines editable after allocation refused", "throw:*", r.startsWith("throw") ? "throw:*" : r);
  const s2 = getImportShipmentById(s.id)!;
  console.log("INFO AM-60 shipment lines after edit:", JSON.stringify(s2.lines));
  // tolerance
  const s3 = createImportShipment(shipForm(c, [[c.itemA, 1, 100, 1], [c.itemB, 1, 100, 1]]));
  const tol = tryCode(() => computeImportCostAllocation(s3, { charges: [{ id: "x", amount: 100, allocationMethod: null }], allocationMethod: "manual", manualShares: [{ itemId: c.itemA, amount: 50 }, { itemId: c.itemB, amount: 49.99 }] }));
  check("AM-60", "manual shares summing 99.99 vs 100 accepted (tolerance 0.01)", "ok", tol);
  // approve without submit/review (store)
  const s4 = createImportShipment(shipForm(c, [[c.itemA, 1, 100, 1]]));
  upsertImportCost({ shipmentId: s4.id, allocationMethod: "value", charges: [charge("freight", 10)] });
  const ap = tryCode(() => approveImportCostAllocation(s4.id));
  check("AM-60", "approve-to-catalog without submit/approver refused by store", "throw:*", ap.startsWith("throw") ? "throw:*" : ap);
  // PO received without GR
  const po = createPurchaseOrder({ supplierId: c.sup, orderDate: "2026-02-01", expectedDeliveryDate: "", currency: "USD", notes: "", lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "20" }] } as any);
  setPurchaseOrderStatus(po.id, "submitted"); setPurchaseOrderStatus(po.id, "approved");
  const rcv = tryCode(() => setPurchaseOrderStatus(po.id, "received"));
  check("AM-60", "PO -> received without any GR refused (store)", "throw:*", rcv.startsWith("throw") ? "throw:*" : rcv);
  // re-apply repricing rule twice -> duplicate history
  const pl = createPriceList({ code: "PL1", nameEn: "PL1", nameAr: "PL1", currency: "USD", status: "active" } as any);
  setPriceListItemPrice(pl.id, c.itemA, 15, "USD", "2026-02-01", null);
  const rule = createAutoRepriceRule({ nameEn: "R", nameAr: "R", priceListId: pl.id, ruleType: "margin_on_cost", marginPct: "50", currency: "USD", active: true } as any);
  applyAutoReprice(rule.id);
  const h1 = listPriceHistory().filter((h) => h.itemId === c.itemA && h.priceListId === pl.id).length;
  applyAutoReprice(rule.id);
  const h2 = listPriceHistory().filter((h) => h.itemId === c.itemA && h.priceListId === pl.id).length;
  check("AM-60", "re-applying unchanged rule adds no history row", h1, h2);
}

summary();
