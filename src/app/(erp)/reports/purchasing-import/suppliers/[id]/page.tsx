import { Suspense } from "react";

import { PurchasingSupplierReport } from "@/components/reports/purchasing/purchasing-supplier-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Supplier purchasing report (Annex 01 §7 supplier file, TA2-CSM-06-08). */
export default async function Page({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <PurchasingSupplierReport supplierId={decodeRecordParam(id)} />
    </Suspense>
  );
}
