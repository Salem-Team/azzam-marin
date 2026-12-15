import { Suspense } from "react";

import { LegacyArchiveView } from "@/components/reports/financial/legacy-archive-view";

/** Read-only Quick Systems history archive (CR-LEGACY-ARCHIVE-01). */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <LegacyArchiveView />
    </Suspense>
  );
}
