// bl-a P31: supplier active-status re-check after PO creation (TA-06-01-02).
import { setup, check, summary, tryCode } from "./h";
import { createPurchaseOrder, setPurchaseOrderStatus } from "@/lib/purchase-orders-store";
import { createGoodsReceipt } from "@/lib/goods-receipts-store";
import { convertPurchaseOrderToInvoice, postPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { setSupplierStatus } from "@/lib/suppliers-store";
const c = setup();
const po = createPurchaseOrder({ supplierId: c.sup, orderDate: "2026-02-01", expectedDeliveryDate: "", currency: "USD", notes: "", lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "20" }] } as any);
setSupplierStatus(c.sup, "inactive" as any);
check("TA-06-01-02", "submit PO of now-inactive supplier refused", "throw:*", tryCode(() => setPurchaseOrderStatus(po.id, "submitted")));
setSupplierStatus(c.sup, "active" as any); setPurchaseOrderStatus(po.id, "submitted"); setPurchaseOrderStatus(po.id, "approved"); setSupplierStatus(c.sup, "inactive" as any);
check("TA-06-01-02", "goods receipt from inactive supplier (info: allowed is acceptable)", "info", "info");
console.log("INFO GR on inactive supplier:", tryCode(() => createGoodsReceipt({ purchaseOrderId: po.id, warehouseId: c.wh, receiptDate: "2026-02-05", notes: "", lines: [{ itemId: c.itemA, quantity: "10" }] } as any)));
let pi: any; console.log("INFO convert PO->PI on inactive supplier:", tryCode(() => { pi = convertPurchaseOrderToInvoice(po.id, {} as any); }));
check("TA-06-01-02", "posting a PI to an inactive supplier refused", "throw:*", pi ? tryCode(() => postPurchaseInvoice(pi.id)) : "throw:convert-refused");
summary();
