import { ApprovalRuleDetails } from "@/components/approvals/approval-rule-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ApprovalRulePage({ params }: PageProps) {
  const { id } = await params;
  return <ApprovalRuleDetails ruleId={decodeRecordParam(id)} />;
}
