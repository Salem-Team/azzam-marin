// AM-09 probe: partially invalid payload in a custom-parser store (items) vs loader store (customers).
import "@/lib/test-support/install-local-storage";
import { CATALOG_ITEMS } from "@/config/mock-catalog";
import { INITIAL_CUSTOMERS } from "@/config/mock-customers";
const raw = globalThis.localStorage;
const itemsPayload = JSON.stringify({ version: 1, records: [CATALOG_ITEMS[0], { id: "item-REAL-777", itemCode: "ITM-REAL-777", nameEn: "Real item written by a newer build", newerField: { x: 1 } }] });
const custPayload = JSON.stringify({ version: 1, records: [INITIAL_CUSTOMERS[0], { id: "cus-REAL-9", nameEn: "Real cust missing code" }] });
raw.setItem("azzam-marine:items:v1", itemsPayload);
raw.setItem("azzam-marine:customers:v1", custPayload);
const q = (key: string) => { let n = 0; for (let i = 0; i < raw.length; i++) { const k = raw.key(i)!; if (k.startsWith("azzam-marine:quarantine:v1:") && JSON.parse(raw.getItem(k)!).key === key) n++; } return n; };
(async () => {
  const it = await import("@/lib/items-store");
  const { EMPTY_ITEM_FORM } = await import("@/lib/items/item-validation");
  const cu = await import("@/lib/customers-store");
  it.createItem({ ...EMPTY_ITEM_FORM, itemCode: "ITM-NEXT", nameEn: "n", nameAr: "ن", unitOfMeasure: "PCS" });
  cu.createCustomer({ ...cu.EMPTY_CUSTOMER_FORM, nameEn: "n", nameAr: "ن" } as never);
  console.log(JSON.stringify({
    items: { invalidRecordStillInKey: raw.getItem("azzam-marine:items:v1")!.includes("item-REAL-777"), quarantined: q("azzam-marine:items:v1") },
    customers: { invalidRecordStillInKey: raw.getItem("azzam-marine:customers:v1")!.includes("cus-REAL-9"), quarantined: q("azzam-marine:customers:v1") },
  }, null, 1));
})();
