import { Suspense } from "react";

import { StocktakingDirectory } from "@/components/stocktaking/stocktaking-directory";

export default function StocktakingPage() {
  return (
    <Suspense fallback={null}>
      <StocktakingDirectory />
    </Suspense>
  );
}
