import { Suspense } from "react";

import { PurchasingItemReport } from "@/components/reports/purchasing/purchasing-item-report";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Item purchasing report — quantities, cost history, landed cost (Annex 01 §6.3 / §33). */
export default async function Page({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <PurchasingItemReport itemId={decodeRecordParam(id)} />
    </Suspense>
  );
}
