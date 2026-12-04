import { Suspense } from "react";

import { StockMovementsDirectory } from "@/components/inventory/stock-movements-directory";

export default function StockMovementsPage() {
  return (
    <Suspense fallback={null}>
      <StockMovementsDirectory />
    </Suspense>
  );
}
