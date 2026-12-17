// AM-11 probe: "tab B" saves a full payload to localStorage (exactly what its store persist() does);
// "tab A" (this module graph, hydrated earlier, no reload) then saves. Is tab B's record lost?
import "@/lib/test-support/install-local-storage";
const raw = globalThis.localStorage;
const recs = (k: string) => (JSON.parse(raw.getItem(k)!).records as Array<{ id: string }>).map((r) => r.id);
function tabBAppend(key: string, rec: Record<string, unknown>) {
  const p = JSON.parse(raw.getItem(key)!); p.records = [rec, ...p.records]; raw.setItem(key, JSON.stringify(p));
}
(async () => {
  const cust = await import("@/lib/customers-store");
  const q = await import("@/lib/quotations-store");
  const si = await import("@/lib/sales-invoices-store");
  const out: Record<string, unknown> = {};
  cust.listCustomers();
  // tab B creates a customer
  tabBAppend("azzam-marine:customers:v1", { id: "cus-tabB", code: "CUS-TABB", nameEn: "Tab B customer", nameAr: "ب", status: "active" });
  // tab A creates a customer without having reloaded
  const a = cust.createCustomer({ ...cust.EMPTY_CUSTOMER_FORM, nameEn: "Tab A customer", nameAr: "أ" } as never);
  out.customers_noReload = { tabBRecordSurvives: recs("azzam-marine:customers:v1").includes("cus-tabB"), tabARecord: a.id };

  // Sales invoices: store HAS reloadSalesInvoicesFromStorage, triggered by the bridge on the storage event
  si.listSalesInvoices();
  const before = raw.getItem("azzam-marine:sales-invoices:v1") ?? JSON.stringify({ version: 1, records: [] });
  raw.setItem("azzam-marine:sales-invoices:v1", before);
  tabBAppend("azzam-marine:sales-invoices:v1", { id: "si-tabB", number: "SI-TABB", status: "draft", lines: [], customerId: "x", warehouseId: "y", currency: "USD", invoiceDate: "2026-12-01", paymentMethod: "credit" });
  si.reloadSalesInvoicesFromStorage(); // what CrossTabStoreBridge does on the storage event
  out.salesInvoices_withBridgeReload = { tabBVisibleAfterReload: si.listSalesInvoices().some((i) => i.id === "si-tabB") };
  // race: tab B writes, tab A writes BEFORE the storage event is delivered (same task)
  q.listQuotations();
  tabBAppend("azzam-marine:quotations:v1", { id: "qt-tabB", number: "QT-2026-0001", status: "draft", lines: [], customerId: "x", currency: "USD" });
  const items = await import("@/lib/items-store");
  const it = items.listItems()[0]!;
  const qa = q.createQuotation({ customerId: cust.listCustomers()[0]!.id, quoteDate: "2026-12-01", validUntil: "2026-12-31", currency: "USD", notes: "", lines: [{ itemId: it.id, quantity: "1", unitPrice: "10", discount: "0" }] });
  out.quotations_noReload = { tabBRecordSurvives: recs("azzam-marine:quotations:v1").includes("qt-tabB"), tabANumber: qa.number, tabBNumber: "QT-2026-0001", duplicateNumberAcrossTabs: qa.number === "QT-2026-0001" };
  console.log(JSON.stringify(out, null, 1));
})();
