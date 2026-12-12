// NEW invariant N1: when the quarantine copy cannot be written (quota), saves to that key must be refused (write-block),
// and the refusal must be surfaced (throw / error result), never silently overwrite. One store per process: STORE env.
import "@/lib/test-support/install-local-storage";
const raw = globalThis.localStorage;
const origSet = raw.setItem.bind(raw);
raw.setItem = (k: string, v: string) => {
  if (k.startsWith("azzam-marine:quarantine:v1:")) { const e = new Error("QuotaExceededError"); e.name = "QuotaExceededError"; throw e; }
  origSet(k, v);
};
const STORE = process.env.STORE!;
const BAD = '{"version":1,"records":[{"id":"REAL-1","truncated';
const KEYS: Record<string, string> = {
  items: "azzam-marine:items:v1", suppliers: "azzam-marine:suppliers:v1", spares: "azzam-marine:spare-parts:v1",
  links: "azzam-marine:item-suppliers:v1", audit: "azzam-marine:supplier-audit:v1", closes: "azzam-marine:fiscal-closes:v1",
  customers: "azzam-marine:customers:v1", quotations: "azzam-marine:quotations:v1",
};
const KEY = KEYS[STORE]!;
origSet(KEY, STORE === "audit" ? '{"version":1,"events":[{"id":"REAL-1","trunc' : BAD);
const before = raw.getItem(KEY);
(async () => {
  let err: string | null = null; let listed: unknown = null;
  try {
    if (STORE === "items") { const m = await import("@/lib/items-store"); const { EMPTY_ITEM_FORM } = await import("@/lib/items/item-validation"); listed = m.listItems().length; m.createItem({ ...EMPTY_ITEM_FORM, itemCode: "ITM-WB", nameEn: "n", nameAr: "ن", unitOfMeasure: "PCS" } as never); }
    if (STORE === "suppliers") { const m = await import("@/lib/suppliers-store"); const { EMPTY_SUPPLIER_FORM } = await import("@/lib/suppliers/supplier-validation"); listed = m.listSuppliers().length; m.createSupplier({ ...EMPTY_SUPPLIER_FORM, code: "SUP-WB", nameEn: "n", nameAr: "ن" } as never); }
    if (STORE === "spares") { const m = await import("@/lib/spare-parts-store"); listed = m.listSpareParts().length; const { EMPTY_SPARE_FORM } = await import("@/lib/spare-parts/spare-part-validation"); m.createSparePart({ ...EMPTY_SPARE_FORM, partNumber: "PN-WB", manufacturer: "X", nameEn: "n", nameAr: "ن" } as never); }
    if (STORE === "links") { const m = await import("@/lib/item-suppliers-store"); listed = m.listItemSupplierLinks().length; const { EMPTY_ITEM_SUPPLIER_FORM } = await import("@/lib/item-suppliers/item-supplier-validation"); m.createItemSupplierLink("item-001", { ...EMPTY_ITEM_SUPPLIER_FORM, supplierId: "sup-yanmar", supplierItemCode: "X1", currency: "USD", unitCost: "1" } as never); }
    if (STORE === "audit") { const m = await import("@/lib/suppliers/supplier-audit"); listed = m.listSupplierAudit().length; m.recordSupplierAudit({ action: "supplier.update" as never, supplierId: "sup-y" }); }
    if (STORE === "closes") { const fy = await import("@/lib/fiscal-years-store"); const fc = await import("@/lib/fiscal-close-store"); listed = fc.listFiscalCloses().length; const r = fy.createFiscalYear({ code: "FY-W", nameEn: "W", nameAr: "W", startDate: "2025-01-01", endDate: "2025-12-31" } as never); fc.executeFiscalClose(r.id, "2025-12-31"); }
    if (STORE === "customers") { const m = await import("@/lib/customers-store"); listed = m.listCustomers().length; m.createCustomer({ ...m.EMPTY_CUSTOMER_FORM, nameEn: "n", nameAr: "ن" } as never); }

  } catch (e) { err = (e as Error).message; }
  await new Promise((r) => setTimeout(r, 30));
  const after = raw.getItem(KEY);
  console.log(JSON.stringify({ STORE, listedAfterLoad: listed, keyUnchanged: after === before, errorSurfaced: err, after: after === before ? "UNCHANGED" : (after ?? "").slice(0, 90) }));
  process.exit(0);
})();
