import { Suspense } from "react";

import { CustomerDetailsView } from "@/components/customers/customer-details-view";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { INITIAL_CUSTOMERS } from "@/config/mock-customers";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

export function generateStaticParams() {
  return INITIAL_CUSTOMERS.map((customer) => ({ id: customer.id }));
}

interface PageProps {
  params: Promise<{ id: string }>;
}

function CustomerDetailsFallback() {
  return (
    <PageFrame className="am-page--flow pb-4 lg:pb-6">
      <PageSurface
        fill={false}
        className="min-h-[240px] animate-pulse bg-[color-mix(in_srgb,var(--am-surface-page)_60%,var(--am-surface-raised))]"
        aria-hidden
      >
        <span className="sr-only">Loading</span>
      </PageSurface>
    </PageFrame>
  );
}

export default async function CustomerDetailsPage({ params }: PageProps) {
  const { id: raw } = await params;
  const id = decodeRecordParam(raw);
  return (
    <Suspense fallback={<CustomerDetailsFallback />}>
      <CustomerDetailsView customerId={id} />
    </Suspense>
  );
}
