// Real/demo isolation across page loads. STEP=real|demo|exit|check
import { flush } from "./file-storage";
const raw = globalThis.localStorage;
const STEP = process.env.STEP!;
const realKeys = () => { const m: Record<string, string> = {}; for (let i = 0; i < raw.length; i++) { const k = raw.key(i)!; if (k.startsWith("azzam-marine:") && !k.startsWith("azzam-marine:demo-ws:") && k !== "azzam-marine:workspace:v1" && k !== "azzam-marine:reload-signal:v1") m[k] = raw.getItem(k)!; } return m; };
(async () => {
  const { EMPTY_CUSTOMER_FORM, createCustomer, listCustomers } = await import("@/lib/customers-store");
  const { createQuotation, listQuotations } = await import("@/lib/quotations-store");
  const { createBrand, listBrands } = await import("@/lib/brands-store");
  const { listItems } = await import("@/lib/items-store");
  const { listSpareParts, createSparePart } = await import("@/lib/spare-parts-store");
  const { EMPTY_SPARE_FORM } = await import("@/lib/spare-parts/spare-part-validation");
  const { createItemSupplierLink, listItemSupplierLinks } = await import("@/lib/item-suppliers-store");
  const { listSuppliers } = await import("@/lib/suppliers-store");
  const { createFiscalYear, listFiscalYears } = await import("@/lib/fiscal-years-store");
  const demo = await import("@/lib/demo-data");
  const { listSalesInvoices } = await import("@/lib/sales-invoices-store");
  const { listStockBalances } = await import("@/lib/inventory-stock-store");
  const { listClientActivity } = await import("@/lib/client-activity-store");
  const { getBootWorkspace } = await import("@/lib/storage-workspace");
  const out: Record<string, unknown> = { step: STEP, workspace: getBootWorkspace() };
  if (STEP === "real") {
    const c = createCustomer({ ...EMPTY_CUSTOMER_FORM, nameEn: "REAL-ONLY customer", nameAr: "حقيقي" } as never);
    createQuotation({ customerId: c.id, quoteDate: "2026-12-01", validUntil: "2026-12-31", currency: "USD", notes: "REAL", lines: [{ itemId: listItems()[0]!.id, quantity: "1", unitPrice: "10", discount: "0" }] });
    createBrand({ nameEn: "RealBrand", nameAr: "حقيقية" });
    const sp = createSparePart({ ...EMPTY_SPARE_FORM, nameEn: "REAL spare", nameAr: "قطعة", partNumber: "REAL-PN-1", manufacturer: "Yanmar", unitOfMeasure: "PCS" } as never);
    const spItem = (sp as { item?: { id: string } }).item?.id ?? listItems()[0]!.id;
    createItemSupplierLink(spItem, { supplierId: listSuppliers()[0]!.id, supplierItemCode: "REAL-SIC", purchasePrice: "3", currency: "USD", leadTimeDays: "1", minimumOrderQuantity: "1", notes: "", status: "active" });
    createFiscalYear({ code: "FY-REAL", nameEn: "Real FY", nameAr: "ح", startDate: "2026-01-01", endDate: "2026-12-31" });
    demo.enterDemoWorkspace();
  } else if (STEP === "demo") {
    demo.ensureDemoPackInstalled();
    out.demoSeesRealCustomer = listCustomers().some((c) => c.nameEn === "REAL-ONLY customer");
    out.demoSeesRealQuotation = listQuotations().some((q) => q.notes === "REAL");
    out.demoSeesRealBrand = listBrands().some((b) => b.nameEn === "RealBrand");
    out.demoSeesRealSpare = listSpareParts().some((p) => p.partNumber === "REAL-PN-1");
    out.demoSeesRealLink = listItemSupplierLinks().some((l) => l.supplierItemCode === "REAL-SIC");
    out.demoSeesRealFY = listFiscalYears().some((f) => f.code === "FY-REAL");
    out.demoSeesRealActivity = listClientActivity().some((a) => a.summaryEn.includes("REAL") || a.summaryEn.includes("RealBrand") || a.summaryEn.includes("FY-REAL"));
    out.demoPack = { salesInvoices: listSalesInvoices().length, stockRows: listStockBalances().length };
    const c = createCustomer({ ...EMPTY_CUSTOMER_FORM, nameEn: "DEMO customer", nameAr: "تجريبي" } as never);
    createQuotation({ customerId: c.id, quoteDate: "2026-12-01", validUntil: "2026-12-31", currency: "USD", notes: "DEMO", lines: [{ itemId: listItems()[0]!.id, quantity: "1", unitPrice: "10", discount: "0" }] });
    createBrand({ nameEn: "DemoBrand", nameAr: "تجريبية" });
    createFiscalYear({ code: "FY-DEMO", nameEn: "Demo FY", nameAr: "ت", startDate: "2027-01-01", endDate: "2027-12-31" });
  } else if (STEP === "exit") {
    out.report = demo.exitDemoWorkspace();
  } else if (STEP === "check") {
    out.realCustomers = listCustomers().map((c) => c.nameEn);
    out.realQuotationNotes = listQuotations().map((q) => q.notes);
    out.realBrands = listBrands().map((b) => b.nameEn);
    out.realFY = listFiscalYears().map((f) => f.code);
    out.realSalesInvoices = listSalesInvoices().length;
    out.realStockRows = listStockBalances().length;
    out.demoKeysLeft = Object.keys(Object.fromEntries([...Array(raw.length).keys()].map((i) => [raw.key(i)!, 1]))).filter((k) => k.startsWith("azzam-marine:demo-ws:")).length;
  }
  if (process.env.REAL_SNAPSHOT_OUT) { const { writeFileSync } = await import("node:fs"); writeFileSync(process.env.REAL_SNAPSHOT_OUT, JSON.stringify(realKeys())); }
  if (process.env.REAL_SNAPSHOT_CMP) { const { readFileSync } = await import("node:fs"); const prev = JSON.parse(readFileSync(process.env.REAL_SNAPSHOT_CMP, "utf8")); const now = realKeys(); out.realKeysChanged = [...new Set([...Object.keys(prev), ...Object.keys(now)])].filter((k) => prev[k] !== now[k]); }
  console.log(JSON.stringify(out));
  flush();
})();
