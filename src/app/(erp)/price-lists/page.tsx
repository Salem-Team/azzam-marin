import { Suspense } from "react";

import { PriceListsHub } from "@/components/pricing/price-lists/price-lists-hub";

export default function PriceListsPage() {
  return (
    <Suspense fallback={null}>
      <PriceListsHub />
    </Suspense>
  );
}
