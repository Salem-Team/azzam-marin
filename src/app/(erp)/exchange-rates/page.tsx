import { Suspense } from "react";

import { ExchangeRatesHub } from "@/components/pricing/exchange-rates/exchange-rates-hub";

export default function ExchangeRatesPage() {
  return (
    <Suspense fallback={null}>
      <ExchangeRatesHub />
    </Suspense>
  );
}
