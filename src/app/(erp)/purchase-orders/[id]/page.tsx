import { PurchaseOrderResolver } from "@/components/purchasing/purchase-order-resolver";
import { PURCHASE_ORDERS } from "@/config/mock-dashboard";
import { allSupplierLinkedPoIds } from "@/config/mock-supplier-ledger";
import { decodeRecordParam } from "@/lib/record-routes";

/** CR-PI-03 — forwards to the purchase invoice that represents the order. */
export const instant = false;

export function generateStaticParams() {
  const ids = new Set<string>([
    ...PURCHASE_ORDERS.map((order) => order.id),
    ...allSupplierLinkedPoIds(),
  ]);
  return [...ids].map((id) => ({ id }));
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function PurchaseOrderDetailsPage({ params }: PageProps) {
  const { id: raw } = await params;
  return <PurchaseOrderResolver id={decodeRecordParam(raw)} />;
}
