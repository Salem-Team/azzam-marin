// NEW invariant N2: stock ledger = balances. For every (warehouse,item): Σ signed movements (movementDirection) == stored balance,
// and every movement has a definite direction. Also checks the stored (reloaded) payload, not only memory.
import { setup, inv, line } from "@/lib/test-support/finance-fixture";
import { createWarehouse } from "@/lib/warehouses-store";
import { createItem } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import * as st from "@/lib/inventory-stock-store";
import * as si from "@/lib/sales-invoices-store";
import * as sr from "@/lib/sales-returns-store";
import * as stk from "@/lib/stocktaking-store";

const c = setup({ cashUsd: 100000 });
const steps: Record<string, string> = {};
const tryStep = (n: string, fn: () => unknown) => { try { fn(); steps[n] = "ok"; } catch (e) { steps[n] = "throw:" + ((e as { code?: string }).code ?? (e as Error).message); } };
const wh2 = createWarehouse({ code: "WH-2", nameEn: "WH2", nameAr: "م٢", kind: "main", status: "active", addressEn: "", addressAr: "", notes: "" } as never).id;
const itemD = createItem({ ...EMPTY_ITEM_FORM, itemCode: "ITM-D", nameEn: "D", nameAr: "د", itemType: "spare_part", unitOfMeasure: "pcs", minStock: "1", costUsd: "3", status: "active" } as never).id;

tryStep("transfer A 10 wh->wh2", () => st.transferStock({ fromWarehouseId: c.wh, toWarehouseId: wh2, itemId: c.itemA, qty: 10, reason: "t" } as never));
let inv1 = "";
tryStep("SI1 post A7 B3", () => { inv1 = si.createSalesInvoice(inv(c, { lines: [line(c.itemA, 7, 20), line(c.itemB, 3, 30)] })).id; si.postSalesInvoice(inv1); });
tryStep("SR A2 post", () => { const r = sr.createSalesReturn({ invoiceId: inv1, warehouseId: c.wh, returnDate: "2026-02-12", reason: "defect", notes: "", lines: [{ itemId: c.itemA, quantity: "2", condition: "sellable" }] } as never); sr.postSalesReturn(r.id); });
tryStep("SI2 post C5 then cancel", () => { const id = si.createSalesInvoice(inv(c, { lines: [line(c.itemC, 5, 10)] })).id; si.postSalesInvoice(id); si.cancelSalesInvoice(id); });
tryStep("adjust-up A3", () => st.receiveStock({ warehouseId: c.wh, itemId: c.itemA, qty: 3, reason: "found", type: "adjustment", referenceType: "adjust-up" }));
tryStep("adjust-down A1", () => st.issueStock({ warehouseId: c.wh, itemId: c.itemA, qty: 1, reason: "damaged", type: "adjustment", referenceType: "adjust-down" }));
tryStep("opening D15 wh2", () => st.postOpeningBalance({ warehouseId: wh2, itemId: itemD, qty: 15, reason: "opening" } as never));
tryStep("stocktake B count 85", () => {
  const s = stk.createStocktakingSession({ kind: "periodic", warehouseId: c.wh, scopeMode: "selected", itemIds: [c.itemB] } as never);
  const l = stk.getStocktakingSession(s.id)!.lines.find((x) => x.itemId === c.itemB)!;
  stk.setStocktakingLineCount(s.id, l.id, 85); stk.submitStocktakingSession(s.id); stk.approveStocktakingSession(s.id); stk.applyStocktakingSession(s.id);
});
tryStep("fractional qty A 0.1 x3 in, 0.3 out", () => { for (let i = 0; i < 3; i++) st.receiveStock({ warehouseId: wh2, itemId: c.itemA, qty: 0.1, reason: "frac", type: "adjustment", referenceType: "adjust-up" }); st.issueStock({ warehouseId: wh2, itemId: c.itemA, qty: 0.3, reason: "frac", type: "adjustment", referenceType: "adjust-down" }); });

// Expected by hand (computed before running):
const expected: Record<string, number> = {
  [`${c.wh}|${c.itemA}`]: 100 - 10 - 7 + 2 + 3 - 1, // 87
  [`${c.wh}|${c.itemB}`]: 85,                       // 100-3 = 97, stocktake to 85
  [`${c.wh}|${c.itemC}`]: 100,                      // -5 +5 on cancel
  [`${wh2}|${c.itemA}`]: 10,                        // +0.3 -0.3 must net to exactly 10
  [`${wh2}|${itemD}`]: 15,
};
function check(label: string, balances: readonly { warehouseId: string; itemId: string; qty: number }[], movements: readonly st.StockMovement[]) {
  const sums = new Map<string, number>(); const unsigned: string[] = [];
  for (const m of movements) {
    const d = st.movementDirection(m);
    if (!d) { unsigned.push(`${m.type}:${m.referenceType ?? ""}:${m.id}`); continue; }
    if (m.type === "transfer_out" || m.type === "transfer_in" || true) {
      const k = `${m.warehouseId}|${m.itemId}`; sums.set(k, (sums.get(k) ?? 0) + (d === "in" ? m.qty : -m.qty));
    }
  }
  const mismatches: string[] = [];
  const keys = new Set([...sums.keys(), ...balances.map((b) => `${b.warehouseId}|${b.itemId}`)]);
  for (const k of keys) { const b = balances.find((x) => `${x.warehouseId}|${x.itemId}` === k)?.qty ?? 0; const s = sums.get(k) ?? 0; if (Math.abs(b - s) > 1e-9) mismatches.push(`${k}: balance=${b} ledger=${s}`); }
  const expVsActual = Object.fromEntries(Object.entries(expected).map(([k, e]) => { const b = balances.find((x) => `${x.warehouseId}|${x.itemId}` === k)?.qty; return [k.replace(/\|/, " / "), { expected: e, actual: b, ok: b === e }]; }));
  return { label, movements: movements.length, unsignedMovements: unsigned, ledgerMismatches: mismatches, expectedVsActual: expVsActual };
}
const mem = check("in-memory", st.listStockBalances(), st.listStockMovements());
const stored = JSON.parse(localStorage.getItem("azzam-marine:warehouse-stock:v1")!);
const disk = check("stored payload", stored.balances, stored.movements);
const types = [...new Set(st.listStockMovements().map((m) => `${m.type}/${m.referenceType ?? "-"}/${m.direction ?? "∅"}`))];
console.log(JSON.stringify({ steps, mem, disk, movementTypeRefDirection: types }, null, 1));
setTimeout(() => process.exit(0), 50);
