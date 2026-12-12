import { Suspense } from "react";

import { ImportShipmentsHub } from "@/components/import-shipments/shipments-hub";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ImportShipmentsHub />
    </Suspense>
  );
}
