import { Suspense } from "react";

import { PartnerDetailsView } from "@/components/annex02/partner-details-view";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

function PartnerDetailsFallback() {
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

export default async function PartnerDetailsPage({ params }: PageProps) {
  const { id: raw } = await params;
  const id = decodeRecordParam(raw);
  return (
    <Suspense fallback={<PartnerDetailsFallback />}>
      <PartnerDetailsView partnerId={id} />
    </Suspense>
  );
}
