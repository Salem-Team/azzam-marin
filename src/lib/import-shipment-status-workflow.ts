import type { ImportShipmentStatus } from "@/types/import-shipment";

const TERMINAL: ImportShipmentStatus[] = ["closed", "cancelled"];

export const IMPORT_SHIPMENT_TRANSITIONS: Record<
  ImportShipmentStatus,
  readonly ImportShipmentStatus[]
> = {
  draft: ["in_transit", "cancelled"],
  in_transit: ["arrived", "cancelled"],
  arrived: ["cleared", "cancelled"],
  cleared: ["closed"],
  closed: [],
  cancelled: [],
};

export function allowedImportShipmentTransitions(
  from: ImportShipmentStatus,
): readonly ImportShipmentStatus[] {
  return IMPORT_SHIPMENT_TRANSITIONS[from] ?? [];
}

export function canTransitionImportShipmentStatus(
  from: ImportShipmentStatus,
  to: ImportShipmentStatus,
): boolean {
  if (from === to) return true;
  if (TERMINAL.includes(from)) return false;
  return IMPORT_SHIPMENT_TRANSITIONS[from]?.includes(to) ?? false;
}