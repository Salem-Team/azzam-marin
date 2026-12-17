"use client";

/**
 * Management review of audit entries (Annex 01 §34: "يتيح للإدارة مراجعة العمليات
 * الحساسة ومعرفة من قام بالتغيير ومتى وما الذي تم تغييره").
 *
 * Audit entries themselves are never created, edited or deleted by hand — this
 * store only keeps a reviewer's verdict + note *about* an entry. Every edit is
 * appended to `revisions` (nothing is overwritten silently) and written to the
 * activity log with the session actor + ISO time. Browser-local only.
 */

import { useSyncExternalStore } from "react";

import { activityTimestampIso, currentActivityActor, type ActivityActorSnapshot } from "@/lib/activity-actor";
import type { AuditReviewStatus } from "@/lib/audit/audit-log-hub";
import { getBrowserLocalStorage, loadJsonRecords, saveJsonRecords, scheduleStoreEmit } from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";

export const AUDIT_REVIEWS_STORAGE_KEY = "azzam-marine:audit-reviews:v1";

export const AUDIT_REVIEW_STATUSES: readonly AuditReviewStatus[] = ["reviewed", "follow_up", "flagged"];

export interface AuditReviewRevision {
  status: AuditReviewStatus;
  note: string;
  at: string;
  actor: ActivityActorSnapshot;
}

export interface AuditReview {
  eventId: string;
  status: AuditReviewStatus;
  note: string;
  createdAt: string;
  updatedAt: string;
  reviewer: ActivityActorSnapshot;
  /** Oldest first; the last entry equals the current state. */
  revisions: AuditReviewRevision[];
}

export interface AuditReviewInput {
  eventId: string;
  status: AuditReviewStatus;
  note: string;
  /** Short labels of the reviewed entry, for the activity summary. */
  eventLabelEn?: string;
  eventLabelAr?: string;
}

export const AUDIT_REVIEW_NOTE_MAX = 600;

export class AuditReviewError extends Error {
  constructor(public readonly code: "note-required" | "note-too-long" | "event-required") {
    super(code);
  }
}

type Listener = () => void;
const listeners = new Set<Listener>();
let reviews: readonly AuditReview[] = [];
let hydrated = false;
let hydrateScheduled = false;
const EMPTY: readonly AuditReview[] = [];

function emit() {
  for (const l of listeners) l();
}

function isReview(v: unknown): v is AuditReview {
  if (!v || typeof v !== "object") return false;
  const r = v as Partial<AuditReview>;
  return typeof r.eventId === "string" && typeof r.status === "string";
}

function normalize(r: AuditReview): AuditReview {
  const status = AUDIT_REVIEW_STATUSES.includes(r.status) ? r.status : "reviewed";
  return {
    eventId: r.eventId,
    status,
    note: typeof r.note === "string" ? r.note : "",
    createdAt: r.createdAt || activityTimestampIso(),
    updatedAt: r.updatedAt || r.createdAt || activityTimestampIso(),
    reviewer: r.reviewer ?? currentActivityActor(),
    revisions: Array.isArray(r.revisions) ? r.revisions : [],
  };
}

function applyStored() {
  if (hydrated || !getBrowserLocalStorage()) return;
  hydrated = true;
  reviews = loadJsonRecords(AUDIT_REVIEWS_STORAGE_KEY, isReview, normalize) ?? [];
}

function ensureHydrated() {
  if (hydrated || !getBrowserLocalStorage()) return;
  applyStored();
  scheduleStoreEmit(emit);
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  if (!hydrated && !hydrateScheduled && getBrowserLocalStorage()) {
    hydrateScheduled = true;
    setTimeout(() => {
      applyStored();
      emit();
    }, 0);
  }
  return () => {
    listeners.delete(listener);
  };
}

export function useAuditReviews(): readonly AuditReview[] {
  return useSyncExternalStore(subscribe, () => reviews, () => EMPTY);
}

export function listAuditReviews(): readonly AuditReview[] {
  ensureHydrated();
  return reviews;
}

/** "Flagged" and "follow-up" need a reason; "reviewed" may be silent. */
export function validateAuditReview(input: AuditReviewInput): void {
  if (!input.eventId.trim()) throw new AuditReviewError("event-required");
  const note = input.note.trim();
  if (note.length > AUDIT_REVIEW_NOTE_MAX) throw new AuditReviewError("note-too-long");
  if (input.status !== "reviewed" && !note) throw new AuditReviewError("note-required");
}

/** Create or update the review of one audit entry. */
export function saveAuditReview(input: AuditReviewInput): AuditReview {
  validateAuditReview(input);
  ensureHydrated();
  const actor = currentActivityActor();
  const at = activityTimestampIso();
  const note = input.note.trim();
  const existing = reviews.find((r) => r.eventId === input.eventId);
  const revision: AuditReviewRevision = { status: input.status, note, at, actor };
  const next: AuditReview = existing
    ? { ...existing, status: input.status, note, updatedAt: at, reviewer: actor, revisions: [...existing.revisions, revision] }
    : { eventId: input.eventId, status: input.status, note, createdAt: at, updatedAt: at, reviewer: actor, revisions: [revision] };
  reviews = existing ? reviews.map((r) => (r.eventId === input.eventId ? next : r)) : [next, ...reviews];
  saveJsonRecords(AUDIT_REVIEWS_STORAGE_KEY, reviews, normalize);
  emit();

  const labelEn = input.eventLabelEn ? ` — ${input.eventLabelEn}` : "";
  const labelAr = input.eventLabelAr ? ` — ${input.eventLabelAr}` : "";
  const statusEn = { reviewed: "reviewed", follow_up: "follow-up", flagged: "flagged" }[input.status];
  const statusAr = { reviewed: "تمت المراجعة", follow_up: "تحتاج متابعة", flagged: "مُعلَّمة" }[input.status];
  logClientActivity({
    entityType: "audit_review",
    entityId: input.eventId,
    action: existing ? "update" : "create",
    summaryEn: `Audit entry ${input.eventId} marked ${statusEn}${labelEn}`,
    summaryAr: `مراجعة سجل العمليات ${input.eventId}: ${statusAr}${labelAr}`,
    actor,
    createdAt: at,
    detailBefore: existing ? JSON.stringify({ status: existing.status, note: existing.note }) : null,
    detailAfter: JSON.stringify({ status: input.status, note }),
  });
  return next;
}

export function __resetAuditReviewsForTests(): void {
  reviews = [];
  hydrated = false;
  hydrateScheduled = false;
}
