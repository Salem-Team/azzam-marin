import { isoDateString } from "@/lib/date-range";
import type { CashMovement } from "@/types/finance";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * AM-41 / D3: business day of a treasury movement — the source document's date
 * (voucher, contribution, withdrawal) when it was recorded, else the local day
 * of the posting timestamp. `at` stays the posting time (audit), never edited.
 * The fallback uses the local day, not `at.slice(0, 10)` (the UTC day).
 */
export function movementDay(m: Pick<CashMovement, "at" | "documentDate">): string {
  if (m.documentDate && ISO_DAY.test(m.documentDate)) return m.documentDate;
  const d = new Date(m.at);
  return Number.isNaN(d.getTime()) ? m.at.slice(0, 10) : isoDateString(d);
}

/** Oldest-first order: business day, then posting time, then id. */
export function compareMovements(
  a: Pick<CashMovement, "at" | "documentDate" | "id">,
  b: Pick<CashMovement, "at" | "documentDate" | "id">,
): number {
  return (
    movementDay(a).localeCompare(movementDay(b)) ||
    a.at.localeCompare(b.at) ||
    a.id.localeCompare(b.id)
  );
}

/** A movement's document date to store, or null when the input is not a calendar day. */
export function normalizeDocumentDate(value: string | null | undefined): string | null {
  const v = value?.trim().slice(0, 10) ?? "";
  if (!ISO_DAY.test(v)) return null;
  const d = new Date(`${v}T00:00:00`);
  return !Number.isNaN(d.getTime()) && isoDateString(d) === v ? v : null;
}
