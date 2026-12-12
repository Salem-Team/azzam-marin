import { ContainerDetails } from "@/components/containers/container-details";
import { decodeRecordParam } from "@/lib/record-routes";

/** Dynamic record pages use pathname-aware shell chrome. */
export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ContainerDetailsPage({ params }: PageProps) {
  const { id } = await params;
  return <ContainerDetails containerId={decodeRecordParam(id)} />;
}
