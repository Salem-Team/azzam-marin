import { Suspense } from "react";

import { PriceHistoryHub } from "@/components/pricing/price-history/price-history-hub";

export default function PriceHistoryPage() {
  return (
    <Suspense fallback={null}>
      <PriceHistoryHub />
    </Suspense>
  );
}
