import { Suspense } from "react";

import { SalesInvoicesDirectory } from "@/components/sales/sales-invoices-directory";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SalesInvoicesDirectory />
    </Suspense>
  );
}
