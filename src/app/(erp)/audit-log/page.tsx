import { Suspense } from "react";

import { AuditLogHub } from "@/components/audit/audit-log-hub";

export default function AuditLogPage() {
  return (
    <Suspense fallback={null}>
      <AuditLogHub />
    </Suspense>
  );
}
