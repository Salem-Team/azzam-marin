import { Suspense } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { EngineDetailsView } from "@/components/marine-engines/engine-details-view";
import { MARINE_ENGINES } from "@/config/mock-catalog";
import { decodeRecordParam } from "@/lib/record-routes";

export const instant = false;

export function generateStaticParams() {
  return MARINE_ENGINES.map((engine) => ({ id: engine.id }));
}

interface PageProps {
  params: Promise<{ id: string }>;
}

function EngineDetailsFallback() {
  return (
    <PageFrame>
      <PageSurface className="items-center justify-center p-8 text-center">
        <p className="text-[13px] text-[var(--am-text-secondary)]">…</p>
      </PageSurface>
    </PageFrame>
  );
}

export default async function MarineEngineDetailsPage({ params }: PageProps) {
  const { id: raw } = await params;
  const id = decodeRecordParam(raw);
  return (
    <Suspense fallback={<EngineDetailsFallback />}>
      <EngineDetailsView engineId={id} />
    </Suspense>
  );
}
