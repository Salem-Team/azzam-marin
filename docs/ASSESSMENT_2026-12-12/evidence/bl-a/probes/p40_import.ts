// bl-a P40: import shipments (TA-06-02) and landed-cost allocation (TA-06-03, TA-33, AUD-IMP).
import { setup, check, summary, tryCode } from "./h";
import { createImportShipment, getImportShipmentById, setImportShipmentStatus, updateImportShipment } from "@/lib/import-shipments-store";
import { upsertImportCost, previewImportCostAllocation, approveImportCostAllocation, submitImportCostForReview, getImportCostByShipmentId, computeImportCostAllocation } from "@/lib/import-costs-store";
import { getItemById } from "@/lib/items-store";

const sf = (c: any, lines: Array<[string, number, number, number]>, extra: Record<string, unknown> = {}) => ({ supplierId: c.sup, purchaseOrderId: "", status: "in_transit", shipDate: "2026-02-01", expectedArrivalDate: "2026-02-20", actualArrivalDate: "", containerNumber: "MSKU1234567", sealNumber: "", vesselName: "", billOfLading: "", shippingCompany: "Maersk", loadingPort: "Shanghai", arrivalPort: "Alexandria", documentNotes: "", lines: lines.map(([itemId, q, u, w]) => ({ itemId, quantity: String(q), unitCost: String(u), weightKg: String(w) })), ...extra } as any);
const ch = (kind: string, amount: number, o: Record<string, unknown> = {}) => ({ kind, descriptionEn: kind, descriptionAr: kind, amount: String(amount), ...o } as any);
const r4 = (n: number) => Math.round(n * 10000) / 10000;

const c = setup();
// TA-06-02 fields
const s = createImportShipment(sf(c, [[c.itemA, 10, 50, 2], [c.itemB, 5, 200, 10], [c.itemC, 20, 25, 0.5]]));
const g = getImportShipmentById(s.id)!;
check("TA-06-02-01..06", "container/shipping co/ports/ship date/ETA stored", ["MSKU1234567", "Maersk", "Shanghai", "Alexandria", "2026-02-01", "2026-02-20"], [g.container.containerNumber, g.container.shippingCompany, g.container.loadingPort, g.container.arrivalPort, g.shipDate, g.expectedArrivalDate]);
check("TA-06-02-06", "ETA before ship date refused", "throw:eta-before-ship", tryCode(() => createImportShipment(sf(c, [[c.itemA, 1, 1, 1]], { expectedArrivalDate: "2026-01-01" }))));
const closed = tryCode(() => createImportShipment(sf(c, [[c.itemA, 1, 1, 1]], { status: "closed" })));
check("TA-06-02-07/AM-49", "shipment cannot be created directly as closed", "throw:*", closed);
const early = tryCode(() => createImportShipment(sf(c, [[c.itemA, 1, 1, 1]], { status: "cleared", shipDate: "", expectedArrivalDate: "2026-06-01", actualArrivalDate: "2025-06-01" })));
check("TA-06-02-07/AM-49", "cleared with actual arrival a year before ETA refused", "throw:*", early);
check("TA-06-02-07", "illegal status jump in_transit -> draft refused", "throw:*", tryCode(() => setImportShipmentStatus(s.id, "draft" as any)));
// mixed allocation (hand):
// goods A 500, B 1000, C 500 = 2000 USD. weights (line) A 20, B 50, C 10 = 80. qty 35.
// freight 400 USD by weight: A 100, B 250, C 50. insurance 100 by value: A 25, B 50, C 25.
// customs 26,000 EGP @52 = 500 USD by quantity: A 142.8571, B 71.4286, C 285.7143.
// landed unit: A 50+267.8571/10 = 76.7857 ; B 200+371.4286/5 = 274.2857 ; C 25+360.7143/20 = 43.0357
upsertImportCost({ shipmentId: s.id, allocationMethod: "value", charges: [ch("freight", 400, { allocationMethod: "weight" }), ch("insurance", 100, { allocationMethod: "value" }), ch("customs", 26000, { currency: "EGP", fxRate: "52", allocationMethod: "quantity" })] });
const pv = previewImportCostAllocation(s.id);
check("TA-33-01/06", "total charges before allocation 1,000 USD", 1000, pv.totalCharges);
check("TA-33-02..04", "landed unit A/B/C = 76.7857 / 274.2857 / 43.0357", [76.7857, 274.2857, 43.0357], pv.lines.map((l) => r4(l.allocatedUnitCost)));
check("TA-33-07", "sum allocated = charges (1,000)", 1000, pv.totalAllocated, 0.01);
check("TA-33-07", "preview does not mutate shipment", null, getImportShipmentById(s.id)!.lines[0]!.allocatedUnitCost ?? null);
// rounding: 3 equal lines, 100 by value -> 33.333.. each, total exactly 100
const s3 = createImportShipment(sf(c, [[c.itemA, 1, 10, 1], [c.itemB, 1, 10, 1], [c.itemC, 1, 10, 1]]));
upsertImportCost({ shipmentId: s3.id, allocationMethod: "value", charges: [ch("freight", 100)] });
const p3 = previewImportCostAllocation(s3.id);
check("TA-33-02", "3-way value split: each 33.3333, total allocated 100", [33.3333, 100], [r4(p3.lines[0]!.shareTotal), Math.round(p3.totalAllocated * 100) / 100]);
// weight missing
const sw = createImportShipment(sf(c, [[c.itemA, 1, 10, 0], [c.itemB, 1, 10, 3]]));
check("TA-33-04", "weight method with a zero-weight line refused", "throw:missing-weight", tryCode(() => upsertImportCost({ shipmentId: sw.id, allocationMethod: "weight", charges: [ch("freight", 10)] }) && previewImportCostAllocation(sw.id)));
// manual
const sm = createImportShipment(sf(c, [[c.itemA, 1, 100, 1], [c.itemB, 1, 100, 1], [c.itemC, 1, 100, 1]]));
upsertImportCost({ shipmentId: sm.id, allocationMethod: "manual", charges: [ch("freight", 90)], manualShares: [{ itemId: c.itemA, amount: "70" }, { itemId: c.itemB, amount: "10" }, { itemId: c.itemC, amount: "10" }] });
check("TA-33-05", "document manual 70/10/10 honoured", [70, 10, 10], previewImportCostAllocation(sm.id).lines.map((l) => Math.round(l.shareTotal * 100) / 100));
check("TA-33-05", "manual shares 89.98 vs 90 refused", "throw:*", tryCode(() => computeImportCostAllocation(getImportShipmentById(sm.id)!, { charges: [{ id: "x", amount: 90, allocationMethod: null } as any], allocationMethod: "manual", manualShares: [{ itemId: c.itemA, amount: 70 }, { itemId: c.itemB, amount: 10 }, { itemId: c.itemC, amount: 9.98 }] })));
check("TA-33-05/AM-60", "manual shares 89.99 vs 90 refused (exact match)", "throw:*", tryCode(() => computeImportCostAllocation(getImportShipmentById(sm.id)!, { charges: [{ id: "x", amount: 90, allocationMethod: null } as any], allocationMethod: "manual", manualShares: [{ itemId: c.itemA, amount: 70 }, { itemId: c.itemB, amount: 10 }, { itemId: c.itemC, amount: 9.99 }] })));
check("TA-33-05/AM-60", "manual shares 50 + 49.995 vs 100 accepted? (tolerance 0.01)", "throw:*", tryCode(() => computeImportCostAllocation(getImportShipmentById(sm.id)!, { charges: [{ id: "x", amount: 100, allocationMethod: null } as any], allocationMethod: "manual", manualShares: [{ itemId: c.itemA, amount: 50 }, { itemId: c.itemB, amount: 49.995 }, { itemId: c.itemC, amount: 0 }] })));
// per-charge manual mixed with a per-charge quantity charge (TA-33-06)
const mix = computeImportCostAllocation(getImportShipmentById(sm.id)!, { charges: [{ id: "f", amount: 90, allocationMethod: "manual" } as any, { id: "q", amount: 30, allocationMethod: "quantity" } as any], allocationMethod: "value", manualShares: [{ itemId: c.itemA, amount: 70 }, { itemId: c.itemB, amount: 10 }, { itemId: c.itemC, amount: 10 }] });
check("TA-33-06/AM-14", "per-charge manual 70/10/10 + qty 30 => 80/20/20", [80, 20, 20], mix.lines.map((l) => Math.round(l.shareTotal * 100) / 100));
// approval flow
check("AUD-IMP-08", "approve without submit-for-review refused by store", "throw:*", tryCode(() => approveImportCostAllocation(s3.id)));
submitImportCostForReview(getImportCostByShipmentId(s.id)!.id);
const apr = approveImportCostAllocation(s.id);
const it = getItemById(c.itemA)! as any;
check("AUD-IMP-10", "lastLandedCostUsd on item A = 76.7857", 76.7857, r4(it.lastLandedCostUsd));
check("AUD-IMP-10 (DEC-TA2-COST-01)", "catalog costUsd updated to landed (basis open)", 76.7857, r4(it.costUsd));
check("AUD-IMP-11", "allocation record kept (snapshot lines 3, totals 1000)", [3, 1000, 1000], [(apr as any).allocationSnapshot?.length, apr.allocationTotalCharges, apr.allocationTotalAllocated]);
check("AUD-IMP-09", "second approve idempotent (same allocatedAt)", apr.allocatedAt, approveImportCostAllocation(s.id).allocatedAt);
check("AUD-IMP-11/AM-60", "shipment qty edit after allocation refused", "throw:*", tryCode(() => updateImportShipment(s.id, sf(c, [[c.itemA, 20, 50, 2], [c.itemB, 5, 200, 10], [c.itemC, 20, 25, 0.5]]))));
check("AUD-IMP-11", "history has events", true, (getImportCostByShipmentId(s.id)!.history ?? []).length >= 2);
summary();
