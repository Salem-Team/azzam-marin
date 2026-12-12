/**
 * Annex 02 TA2-CSM-02 container tracking stages and their mapping onto the
 * frontend lifecycle status (`DEC-TA2-CSM-MAP`).
 *
 * | Annex 02 stage                 | Stage id          | Lifecycle status |
 * |--------------------------------|-------------------|------------------|
 * | At Factory                     | at_factory        | draft            |
 * | Preparing for Shipment         | preparing         | draft            |
 * | Shipped / In Transit           | in_transit        | in_transit       |
 * | At Port                        | at_port           | arrived          |
 * | In Customs                     | in_customs        | arrived          |
 * | Customs Clearance Completed    | customs_cleared   | cleared          |
 * | Arrived                        | arrived           | cleared          |
 * | Received in Warehouse          | received          | cleared          |
 * | Closed                         | closed            | closed           |
 *
 * Stages only move forward. A move may stay inside the current lifecycle
 * status or step to the next one — never skip a status (TA2-CSM-02-03).
 * "Received in Warehouse" and "Closed" require the goods to be posted to
 * stock first (goods receipt or direct import receipt).
 */

import { canTransitionImportShipmentStatus } from "@/lib/import-shipment-status-workflow";
import type {
  ImportShipmentRecord,
  ImportShipmentStage,
  ImportShipmentStatus,
} from "@/types/import-shipment";

export const IMPORT_SHIPMENT_STAGES: readonly ImportShipmentStage[] = [
  "at_factory",
  "preparing",
  "in_transit",
  "at_port",
  "in_customs",
  "customs_cleared",
  "arrived",
  "received",
  "closed",
];

export const STAGE_STATUS: Record<ImportShipmentStage, ImportShipmentStatus> = {
  at_factory: "draft",
  preparing: "draft",
  in_transit: "in_transit",
  at_port: "arrived",
  in_customs: "arrived",
  customs_cleared: "cleared",
  arrived: "cleared",
  received: "cleared",
  closed: "closed",
};

/** Default stage for a lifecycle status (legacy records without a stage). */
export const STATUS_DEFAULT_STAGE: Record<ImportShipmentStatus, ImportShipmentStage> = {
  draft: "at_factory",
  in_transit: "in_transit",
  arrived: "at_port",
  cleared: "customs_cleared",
  closed: "closed",
  cancelled: "at_factory",
};

/** Stages a new shipment may start in (pre-arrival only). */
export const INITIAL_STAGES: readonly ImportShipmentStage[] = [
  "at_factory",
  "preparing",
  "in_transit",
];

/** Stages that need goods posted to stock before they can be reached. */
export const STOCK_GATED_STAGES: readonly ImportShipmentStage[] = ["received", "closed"];

export function isImportShipmentStage(value: unknown): value is ImportShipmentStage {
  return typeof value === "string" && (IMPORT_SHIPMENT_STAGES as readonly string[]).includes(value);
}

export function stageIndex(stage: ImportShipmentStage): number {
  return IMPORT_SHIPMENT_STAGES.indexOf(stage);
}

/**
 * Effective tracking stage. A stored stage is used only while it agrees with
 * the lifecycle status (other flows — goods receipts, direct stock posts —
 * may move the status without touching the stage).
 */
export function resolveShipmentStage(
  shipment: Pick<ImportShipmentRecord, "status" | "stage" | "stockPostedAt">,
): ImportShipmentStage {
  const stored = shipment.stage;
  if (shipment.status === "cancelled") {
    return stored && isImportShipmentStage(stored) ? stored : "at_factory";
  }
  if (stored && isImportShipmentStage(stored) && STAGE_STATUS[stored] === shipment.status) {
    return stored;
  }
  return STATUS_DEFAULT_STAGE[shipment.status];
}

export type StageBlockReason = "terminal" | "backward" | "skip" | "stock-required";

export function stageBlockReason(
  shipment: Pick<ImportShipmentRecord, "status" | "stage" | "stockPostedAt">,
  target: ImportShipmentStage,
): StageBlockReason | null {
  if (shipment.status === "closed" || shipment.status === "cancelled") return "terminal";
  const current = resolveShipmentStage(shipment);
  if (stageIndex(target) <= stageIndex(current)) return "backward";
  const from = shipment.status;
  const to = STAGE_STATUS[target];
  if (from !== to && !canTransitionImportShipmentStatus(from, to)) return "skip";
  if (STOCK_GATED_STAGES.includes(target) && !shipment.stockPostedAt) return "stock-required";
  return null;
}

/** Forward stages reachable from the current one, with a block reason when not allowed. */
export function nextStageOptions(
  shipment: Pick<ImportShipmentRecord, "status" | "stage" | "stockPostedAt">,
): { stage: ImportShipmentStage; blocked: StageBlockReason | null }[] {
  const current = stageIndex(resolveShipmentStage(shipment));
  return IMPORT_SHIPMENT_STAGES.slice(current + 1)
    .map((stage) => ({ stage, blocked: stageBlockReason(shipment, stage) }))
    .filter((o) => o.blocked !== "skip");
}

/** The single recommended next stage (first reachable one), if any. */
export function recommendedNextStage(
  shipment: Pick<ImportShipmentRecord, "status" | "stage" | "stockPostedAt">,
): ImportShipmentStage | null {
  const current = stageIndex(resolveShipmentStage(shipment));
  const next = IMPORT_SHIPMENT_STAGES[current + 1];
  return next ?? null;
}

/** TA2-CSM-01-11 customs status — derived from the tracking stage. */
export type CustomsStatus = "not_started" | "awaiting" | "in_progress" | "cleared";

export function customsStatusOf(stage: ImportShipmentStage): CustomsStatus {
  const i = stageIndex(stage);
  if (i < stageIndex("at_port")) return "not_started";
  if (stage === "at_port") return "awaiting";
  if (stage === "in_customs") return "in_progress";
  return "cleared";
}

/** Whether the shipment still counts as "on the way" for ETA / delay tracking. */
export function isPreArrival(stage: ImportShipmentStage): boolean {
  return stageIndex(stage) < stageIndex("at_port");
}
