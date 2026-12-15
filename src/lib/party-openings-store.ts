/**
 * Customer / supplier opening balances (CR-LOCAL-DB-01 legacy migration;
 * TA3 D-05 "رصيد افتتاحي"). One posted record per party + currency, carried
 * into AR/AP balances, statements and aging like a dated invoice or credit.
 * Frontend-local — not a server GL.
 */

import { activityTimestampIso, currentActivityActor } from "@/lib/activity-actor";
import { loadJsonRecords, saveJsonRecords } from "@/lib/browser-entity-store";

export const PARTY_OPENINGS_STORAGE_KEY = "azzam-marine:party-openings:v1";

export type PartyOpeningPartyType = "customer" | "supplier";
/** `owed_to_us`: customer owes us / supplier advance. `owed_by_us`: we owe the party. */
export type PartyOpeningDirection = "owed_to_us" | "owed_by_us";

export interface PartyOpeningRecord {
  id: string;
  number: string;
  partyType: PartyOpeningPartyType;
  partyId: string;
  currency: "USD" | "EGP";
  direction: PartyOpeningDirection;
  amount: number;
  asOfDate: string;
  notes: string;
  createdAt: string;
  createdBy: string;
}

function isRecord(v: unknown): v is PartyOpeningRecord {
  const r = v as Partial<PartyOpeningRecord> | null;
  return (
    !!r &&
    typeof r.id === "string" &&
    (r.partyType === "customer" || r.partyType === "supplier") &&
    typeof r.partyId === "string" &&
    (r.currency === "USD" || r.currency === "EGP") &&
    (r.direction === "owed_to_us" || r.direction === "owed_by_us") &&
    typeof r.amount === "number" &&
    typeof r.asOfDate === "string"
  );
}

/** Aging rows use the opening's id in place of an invoice id. */
export function isPartyOpeningId(id: string): boolean {
  return id.startsWith("pob-");
}

export function listPartyOpenings(filter?: {
  partyType?: PartyOpeningPartyType;
  partyId?: string;
  asOf?: string;
}): PartyOpeningRecord[] {
  return (loadJsonRecords(PARTY_OPENINGS_STORAGE_KEY, isRecord, (r) => r) ?? []).filter(
    (r) =>
      (!filter?.partyType || r.partyType === filter.partyType) &&
      (!filter?.partyId || r.partyId === filter.partyId) &&
      (!filter?.asOf || r.asOfDate <= filter.asOf),
  );
}

export class PartyOpeningError extends Error {
  constructor(public code: "invalid-amount" | "invalid-date" | "write-failed") {
    super(code);
  }
}

/**
 * Sets the opening balance of one party in one currency, replacing any earlier
 * one (never two per party + currency). Amount 0 removes it.
 */
export function setPartyOpening(input: {
  partyType: PartyOpeningPartyType;
  partyId: string;
  currency: "USD" | "EGP";
  direction: PartyOpeningDirection;
  amount: number;
  asOfDate: string;
  notes?: string;
}): PartyOpeningRecord | null {
  if (!Number.isFinite(input.amount) || input.amount < 0) throw new PartyOpeningError("invalid-amount");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.asOfDate)) throw new PartyOpeningError("invalid-date");
  const all = listPartyOpenings();
  const existing = all.find(
    (r) => r.partyType === input.partyType && r.partyId === input.partyId && r.currency === input.currency,
  );
  const rest = all.filter((r) => r !== existing);
  const amount = Math.round(input.amount * 100) / 100;
  let record: PartyOpeningRecord | null = null;
  if (amount > 0) {
    const seq = all.reduce((m, r) => Math.max(m, Number(r.number.slice(3)) || 0), 0) + 1;
    record = {
      id: existing?.id ?? `pob-${input.partyType}-${input.partyId}-${input.currency}`,
      number: existing?.number ?? `OB-${String(seq).padStart(5, "0")}`,
      partyType: input.partyType,
      partyId: input.partyId,
      currency: input.currency,
      direction: input.direction,
      amount,
      asOfDate: input.asOfDate,
      notes: input.notes ?? "",
      createdAt: activityTimestampIso(),
      createdBy: currentActivityActor().userId,
    };
    rest.push(record);
  }
  if (!saveJsonRecords(PARTY_OPENINGS_STORAGE_KEY, rest, (r) => r).ok) throw new PartyOpeningError("write-failed");
  return record;
}

/** Opening amounts for a party per currency: what they owe us (+) / we owe them (−). */
export function partyOpeningNetByCurrency(
  partyType: PartyOpeningPartyType,
  partyId: string,
  asOf?: string,
): { USD: number; EGP: number } {
  const out = { USD: 0, EGP: 0 };
  for (const r of listPartyOpenings({ partyType, partyId, asOf })) {
    out[r.currency] += r.direction === "owed_to_us" ? r.amount : -r.amount;
  }
  return out;
}
