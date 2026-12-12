import { Suspense } from "react";

import { ImportCostsHub } from "@/components/import-costs/import-costs-hub";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ImportCostsHub />
    </Suspense>
  );
}
