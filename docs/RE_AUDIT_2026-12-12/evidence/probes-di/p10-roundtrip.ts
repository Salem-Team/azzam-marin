// Serialization round trip: page load N+1 re-serializes every record of a store (create+delete a transient record);
// untouched records must be byte-identical to what page load N wrote. STEP=write|reload
import { flush } from "./file-storage";
import { readFileSync, writeFileSync } from "node:fs";
const raw = globalThis.localStorage;
const STEP = process.env.STEP!, SNAP = process.env.SNAP!;
const KEYS = ["azzam-marine:customers:v1", "azzam-marine:items:v1", "azzam-marine:quotations:v1", "azzam-marine:warehouses:v1", "azzam-marine:spare-parts:v1"];
const recMap = (k: string) => Object.fromEntries((JSON.parse(raw.getItem(k)!).records as Array<{ id: string }>).map((r) => [r.id, JSON.stringify(r)]));
(async () => {
  const cu = await import("@/lib/customers-store");
  const it = await import("@/lib/items-store");
  const { EMPTY_ITEM_FORM } = await import("@/lib/items/item-validation");
  const q = await import("@/lib/quotations-store");
  const wh = await import("@/lib/warehouses-store");
  const sp = await import("@/lib/spare-parts-store");
  const { EMPTY_SPARE_FORM } = await import("@/lib/spare-parts/spare-part-validation");
  const hub = await import("@/lib/customers-hub");
  if (STEP === "write") {
    const c = cu.createCustomer({ ...cu.EMPTY_CUSTOMER_FORM, nameEn: "  Ünïcødé “quoted” \\ cust  ", nameAr: "عميل \"اختبار\"", notes: "line1\nline2,comma" } as never);
    const i = it.createItem({ ...EMPTY_ITEM_FORM, itemCode: "ITM-RT1", nameEn: "RT item 1/2\" hose", nameAr: "خرطوم", unitOfMeasure: "PCS", costUsd: "0.1", sellUsd: "0.30000000000000004", sellEgp: "15.555" });
    q.createQuotation({ customerId: c.id, quoteDate: "2026-12-01", validUntil: "2026-12-31", currency: "EGP", notes: "rt", lines: [{ itemId: i.id, quantity: "1.5", unitPrice: "33.333", discount: "1.25" }] });
    wh.createWarehouse({ ...wh.EMPTY_WAREHOUSE_FORM, nameEn: "RT WH", nameAr: "م" });
    sp.listSpareParts();
    writeFileSync(SNAP, JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, recMap(k)]))));
  } else {
    const prev = JSON.parse(readFileSync(SNAP, "utf8")) as Record<string, Record<string, string>>;
    // force full re-serialization of each store
    const c = cu.createCustomer({ ...cu.EMPTY_CUSTOMER_FORM, nameEn: "tmp", nameAr: "م" } as never); hub.deleteCustomerIfUnused(c.id);
    const i = it.createItem({ ...EMPTY_ITEM_FORM, itemCode: "ITM-TMP", nameEn: "tmp", nameAr: "م", unitOfMeasure: "PCS" }); it.deleteItem(i.id);
    const qq = q.createQuotation({ customerId: cu.listCustomers()[0]!.id, quoteDate: "2026-12-01", validUntil: "2026-12-31", currency: "USD", notes: "tmp", lines: [{ itemId: it.listItems()[0]!.id, quantity: "1", unitPrice: "1", discount: "0" }] }); q.deleteQuotation(qq.id);
    const w = wh.createWarehouse({ ...wh.EMPTY_WAREHOUSE_FORM, nameEn: "tmp", nameAr: "م" }); wh.deleteWarehouse(w.id);
    const s = sp.createSparePart({ ...EMPTY_SPARE_FORM, nameEn: "tmp", nameAr: "م", partNumber: "TMP-1", manufacturer: "X", unitOfMeasure: "PCS" } as never); sp.deleteSparePart((s as { part: { id: string } }).part.id);
    const res: Record<string, unknown> = {};
    for (const k of KEYS) { const now = recMap(k); const changed = Object.keys(prev[k]!).filter((id) => now[id] !== prev[k]![id]); res[k] = { records: Object.keys(prev[k]!).length, changedAfterRoundTrip: changed, sample: changed[0] ? { before: prev[k]![changed[0]]!.slice(0, 200), after: (now[changed[0]] ?? "MISSING").slice(0, 200) } : null }; }
    console.log(JSON.stringify(res, null, 1));
  }
  flush();
})();
