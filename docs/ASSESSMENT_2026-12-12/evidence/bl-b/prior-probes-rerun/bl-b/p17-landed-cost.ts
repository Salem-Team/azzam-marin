// Landed cost allocation hand-check (value / weight / qty) and shipment-line currency basis
import "@/lib/test-support/install-local-storage";
import { computeImportCostAllocation } from "@/lib/import-costs-store";
const shp: any = { id: "s1", lines: [{ itemId: "a", quantity: 10, unitCost: 100, weightKg: 1 }, { itemId: "b", quantity: 5, unitCost: 400, weightKg: 9 }] };
for (const m of ["value", "weight", "quantity"]) {
  try {
    const r = computeImportCostAllocation(shp, { charges: [{ id: "c1", amount: 300 }], allocationMethod: m as any, manualShares: [] });
    console.log(m, r.lines.map((l) => `${l.itemId}: share ${l.shareTotal.toFixed(2)} unit ${l.allocatedUnitCost.toFixed(2)}`).join(" | "), "allocated", r.totalAllocated);
  } catch (e: any) { console.log(m, "err", e.code); }
}
console.log("expected value: a 1000/3000*300=100 -> unit 110; b 200 -> unit 440. weight(line kg? per-unit?) a?; qty: a 200 unit 120, b 100 unit 420");
