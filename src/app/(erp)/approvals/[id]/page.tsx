import { ApprovalRequestDetails } from "@/components/approvals/approval-request-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ApprovalRequestPage({ params }: PageProps) {
  const { id } = await params;
  return <ApprovalRequestDetails requestId={decodeRecordParam(id)} />;
}
