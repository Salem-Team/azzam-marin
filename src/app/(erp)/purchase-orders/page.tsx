import { redirect } from "next/navigation";

/** CR-PI-03 — purchase orders are handled as purchase invoices. */
export default function PurchaseOrdersPage() {
  redirect("/purchase-invoices");
}
