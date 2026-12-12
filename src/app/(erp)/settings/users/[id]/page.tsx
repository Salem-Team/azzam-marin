import { Suspense } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { UserRecordView } from "@/components/settings/user-record-view";
import { decodeRecordParam } from "@/lib/record-routes";

/** Settings users live in browser storage, not a static catalog. */
export const instant = false;

export function generateStaticParams() {
  return [{ id: "_" }];
}

interface PageProps {
  params: Promise<{ id: string }>;
}

function Fallback() {
  return (
    <PageFrame className="am-page--flow">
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

export default async function SettingsUserPage({ params }: PageProps) {
  const { id: raw } = await params;
  const id = decodeRecordParam(raw);
  return (
    <Suspense fallback={<Fallback />}>
      <UserRecordView userId={id} />
    </Suspense>
  );
}
