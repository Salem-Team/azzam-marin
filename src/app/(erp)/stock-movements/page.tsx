import { Suspense } from "react";

import { StockMovementsHub } from "@/components/stock-movements/stock-movements-hub";

export default function StockMovementsPage() {
  return (
    <Suspense fallback={null}>
      <StockMovementsHub />
    </Suspense>
  );
}
