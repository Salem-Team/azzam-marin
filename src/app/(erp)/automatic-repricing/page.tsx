import { Suspense } from "react";

import { AutoRepricingHub } from "@/components/pricing/auto-repricing/auto-repricing-hub";

export default function AutomaticRepricingPage() {
  return (
    <Suspense fallback={null}>
      <AutoRepricingHub />
    </Suspense>
  );
}
