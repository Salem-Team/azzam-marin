import { Suspense } from "react";

import { SupplierPricesHub } from "@/components/supplier-prices/supplier-prices-hub";

export default function SupplierPurchasePricesPage() {
  return (
    <Suspense fallback={null}>
      <SupplierPricesHub />
    </Suspense>
  );
}
