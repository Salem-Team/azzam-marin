// bl-a P35: supplier record — open POs per currency, transaction log/statement per currency (TA-07-03/07/08).
import { setup, check, summary } from "./h";
import { createPurchaseOrder, setPurchaseOrderStatus } from "@/lib/purchase-orders-store";
import { buildSuppliersHub, buildSupplierStatement } from "@/lib/suppliers-hub";
import { listSuppliers } from "@/lib/suppliers-store";
import { createDirectPurchaseInvoice, postPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { directPi } from "./h";
const c = setup();
const a = createPurchaseOrder({ supplierId: c.sup, orderDate: "2026-02-01", expectedDeliveryDate: "", currency: "USD", notes: "", lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "20" }] } as any);
const b = createPurchaseOrder({ supplierId: c.sup, orderDate: "2026-02-01", expectedDeliveryDate: "", currency: "EGP", notes: "", lines: [{ itemId: c.itemB, quantity: "2", unitPrice: "1000" }] } as any);
for (const p of [a, b]) { setPurchaseOrderStatus(p.id, "submitted"); setPurchaseOrderStatus(p.id, "approved"); }
const period: any = { from: "2026-01-01", to: "2026-12-31" };
const hub = buildSuppliersHub(period, { suppliers: listSuppliers(), asOf: "2026-03-01" });
const row: any = hub.rows.find((r: any) => r.supplierId === c.sup);
check("TA-07-03", "open POs per currency: 2 orders, USD 200, EGP 2,000", [2, 200, 2000], [row.openOrders?.count ?? row.openOrders, hub.openOrders.USD, hub.openOrders.EGP]);
const u = createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemA, quantity: "2", unitPrice: "50" }] })); postPurchaseInvoice(u.id);
const e = createDirectPurchaseInvoice(directPi(c, { currency: "EGP", lines: [{ itemId: c.itemB, quantity: "1", unitPrice: "500" }] })); postPurchaseInvoice(e.id);
const st = buildSupplierStatement(c.sup, period) as any[];
check("TA-07-07/08", "statement split per currency closing USD 100 / EGP 500", [100, 500], ["USD", "EGP"].map((cc) => { const s = st.find((x: any) => x.currency === cc); return s?.closing ?? s?.closingBalance ?? null; }));
summary();
