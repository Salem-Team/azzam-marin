import { Suspense } from "react";

import { CrossRefRecordView } from "@/components/cross-reference/cross-ref-record-view";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { SPARE_PARTS } from "@/config/mock-catalog";
import { decodeRecordParam } from "@/lib/record-routes";

export const instant = false;

export function generateStaticParams() {
  return SPARE_PARTS.map((part) => ({ id: part.id }));
}

interface PageProps {
  params: Promise<{ id: string }>;
}

function CrossRefRecordFallback() {
  return (
    <PageFrame>
      <PageSurface className="items-center justify-center p-8 text-center">
        <p className="text-[13px] text-[var(--am-text-secondary)]">…</p>
      </PageSurface>
    </PageFrame>
  );
}

export default async function CrossReferenceRecordPage({ params }: PageProps) {
  const { id: raw } = await params;
  const id = decodeRecordParam(raw);
  return (
    <Suspense fallback={<CrossRefRecordFallback />}>
      <CrossRefRecordView partId={id} />
    </Suspense>
  );
}
