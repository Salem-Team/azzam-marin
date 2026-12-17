/**
 * Audit log selectors (Annex 01 §34) — hub KPIs, trend, module mix, users,
 * annex coverage, record trail and field-level before/after diffs.
 *
 * Input is the browser-local activity stream (`client-activity-store`) plus the
 * supplier audit adapter. Pure functions; no storage access.
 */

import type { ClientActivityEvent } from "@/lib/client-activity-store";
import type { SupplierAuditEvent } from "@/lib/suppliers/supplier-audit";
import type { ActivityActorSnapshot } from "@/lib/activity-actor";
import {
  ANNEX_OPERATIONS,
  AUDIT_MODULES,
  annexOperationsOf,
  auditActionKind,
  auditModuleOf,
  auditSensitivity,
  type AnnexOperation,
  type AuditActionKind,
  type AuditModule,
  type AuditSensitivity,
} from "@/lib/audit/audit-taxonomy";

/* ─────────────────────────── Rows ─────────────────────────── */

export type AuditSource = "activity" | "supplier-audit";

export interface AuditRow {
  event: ClientActivityEvent;
  source: AuditSource;
  module: AuditModule;
  kind: AuditActionKind;
  sensitivity: AuditSensitivity;
  operations: AnnexOperation[];
  /** Local calendar day (YYYY-MM-DD) of the event. */
  day: string;
  hasDiff: boolean;
}

export type AuditReviewStatus = "reviewed" | "flagged" | "follow_up";

export interface AuditReviewLike {
  eventId: string;
  status: AuditReviewStatus;
}

function localDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function toAuditRow(event: ClientActivityEvent, source: AuditSource = "activity"): AuditRow {
  const operations = annexOperationsOf(event);
  return {
    event,
    source,
    module: auditModuleOf(event.entityType),
    kind: auditActionKind(event.action, event.entityType),
    sensitivity: auditSensitivity(event),
    operations,
    day: localDay(event.createdAt),
    hasDiff: Boolean(event.detailBefore || event.detailAfter),
  };
}

const SUPPLIER_SUMMARY: Record<string, { en: string; ar: string }> = {
  "supplier.create": { en: "Supplier created", ar: "إنشاء مورد" },
  "supplier.update": { en: "Supplier data updated", ar: "تعديل بيانات المورد" },
  "supplier.activate": { en: "Supplier activated", ar: "تفعيل المورد" },
  "supplier.deactivate": { en: "Supplier deactivated", ar: "إيقاف المورد" },
  "supplier.delete": { en: "Supplier deleted", ar: "حذف المورد" },
  "supplier.document.upload": { en: "Supplier document uploaded", ar: "رفع مستند للمورد" },
  "supplier.document.remove": { en: "Supplier document removed", ar: "حذف مستند المورد" },
  "supplier.document.replace": { en: "Supplier document replaced", ar: "استبدال مستند المورد" },
};

/**
 * Supplier audit events live in their own adapter (TA-07-08). Map them into the
 * company audit shape so §34 "supplier data changes" shows up here too.
 */
export function supplierAuditToActivity(e: SupplierAuditEvent, session: ActivityActorSnapshot): ClientActivityEvent {
  const label = SUPPLIER_SUMMARY[e.action] ?? { en: e.action, ar: e.action };
  const code = e.meta?.code ? ` ${e.meta.code}` : "";
  const fields = e.meta?.fields ?? e.fields;
  const file = e.meta?.fileName ? ` · ${e.meta.fileName}` : "";
  const known = e.actor === session.userId;
  const statusBefore = e.meta?.previousStatus;
  const statusAfter = e.meta?.nextStatus;
  return {
    id: e.id,
    entityType: "supplier",
    entityId: e.supplierId,
    action: e.action,
    summaryEn: `${label.en}${code}${file}${fields?.length ? ` (${fields.join(", ")})` : ""}`,
    summaryAr: `${label.ar}${code}${file}${fields?.length ? ` (${fields.join("، ")})` : ""}`,
    createdAt: e.at,
    actorUserId: e.actor,
    actorNameEn: known ? session.nameEn : e.actor,
    actorNameAr: known ? session.nameAr : e.actor,
    actorRoleEn: known ? session.roleEn : "",
    actorRoleAr: known ? session.roleAr : "",
    actorEmail: known ? session.email : "",
    detailBefore: statusBefore ? JSON.stringify({ status: statusBefore }) : null,
    detailAfter: statusAfter ? JSON.stringify({ status: statusAfter }) : fields?.length ? JSON.stringify({ changedFields: fields }) : null,
    ipAddress: null,
  };
}

/** Merge both streams, newest first, skipping exact duplicate ids. */
export function buildAuditRows(
  activity: readonly ClientActivityEvent[],
  supplierAudit: readonly SupplierAuditEvent[],
  session: ActivityActorSnapshot,
): AuditRow[] {
  const seen = new Set<string>();
  const rows: AuditRow[] = [];
  for (const e of activity) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    rows.push(toAuditRow(e, "activity"));
  }
  for (const s of supplierAudit) {
    if (seen.has(s.id)) continue;
    seen.add(s.id);
    rows.push(toAuditRow(supplierAuditToActivity(s, session), "supplier-audit"));
  }
  return rows.sort((a, b) => b.event.createdAt.localeCompare(a.event.createdAt));
}

/* ─────────────────────────── Filters ─────────────────────────── */

export interface AuditFilters {
  period?: { from: string; to: string };
  module?: AuditModule | "all";
  sensitivity?: AuditSensitivity | "all";
  kind?: AuditActionKind | "all";
  operation?: AnnexOperation | "all";
  actorId?: string;
  review?: AuditReviewStatus | "unreviewed" | "all";
  query?: string;
}

export function filterAuditRows(
  rows: readonly AuditRow[],
  filters: AuditFilters,
  reviews: ReadonlyMap<string, AuditReviewLike> = new Map(),
): AuditRow[] {
  const q = (filters.query ?? "").trim().toLowerCase();
  return rows.filter((r) => {
    const e = r.event;
    if (filters.period && (r.day < filters.period.from || r.day > filters.period.to)) return false;
    if (filters.module && filters.module !== "all" && r.module !== filters.module) return false;
    if (filters.sensitivity && filters.sensitivity !== "all" && r.sensitivity !== filters.sensitivity) return false;
    if (filters.kind && filters.kind !== "all" && r.kind !== filters.kind) return false;
    if (filters.operation && filters.operation !== "all" && !r.operations.includes(filters.operation)) return false;
    if (filters.actorId && e.actorUserId !== filters.actorId) return false;
    if (filters.review && filters.review !== "all") {
      const rv = reviews.get(e.id);
      if (filters.review === "unreviewed" ? Boolean(rv) : rv?.status !== filters.review) return false;
    }
    if (!q) return true;
    return [
      e.id,
      e.entityType,
      e.entityId,
      e.action,
      e.summaryEn,
      e.summaryAr,
      e.actorNameEn,
      e.actorNameAr,
      e.actorEmail,
      e.actorUserId,
      e.detailBefore ?? "",
      e.detailAfter ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}

/* ─────────────────────────── Hub ─────────────────────────── */

export interface AuditTrendPoint {
  key: string;
  high: number;
  medium: number;
  low: number;
  total: number;
}

export interface AuditActorRow {
  actorId: string;
  nameEn: string;
  nameAr: string;
  roleEn: string;
  roleAr: string;
  events: number;
  sensitive: number;
  lastAt: string;
}

export interface AuditRecordRow {
  entityType: string;
  entityId: string;
  events: number;
  sensitive: number;
  lastAt: string;
  lastEventId: string;
}

export interface AuditHubReport {
  totals: {
    events: number;
    sensitive: number;
    deletions: number;
    withDiff: number;
    actors: number;
    records: number;
    reviewed: number;
    flagged: number;
    pendingSensitive: number;
  };
  bySensitivity: Record<AuditSensitivity, number>;
  byModule: Record<AuditModule, number>;
  byKind: Record<AuditActionKind, number>;
  coverage: { op: AnnexOperation; count: number; lastAt: string | null }[];
  trend: AuditTrendPoint[];
  trendBucket: "day" | "month";
  actors: AuditActorRow[];
  hotRecords: AuditRecordRow[];
  /** Sensitive events in the period without a management review yet. */
  reviewQueue: AuditRow[];
}

function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00`);
  const b = Date.parse(`${to}T00:00:00`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return localDay(d.toISOString());
}

export function buildAuditTrend(rows: readonly AuditRow[], period: { from: string; to: string }) {
  const span = daysBetween(period.from, period.to);
  const bucket: "day" | "month" = span <= 62 ? "day" : "month";
  const keys: string[] = [];
  if (bucket === "day") {
    for (let i = 0; i <= Math.max(0, span) && i < 400; i += 1) keys.push(addDays(period.from, i));
  } else {
    const [fy, fm] = period.from.split("-").map(Number);
    const [ty, tm] = period.to.split("-").map(Number);
    let y = fy!;
    let m = fm!;
    while ((y < ty! || (y === ty! && m <= tm!)) && keys.length < 120) {
      keys.push(`${y}-${String(m).padStart(2, "0")}`);
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  }
  const map = new Map<string, AuditTrendPoint>(keys.map((k) => [k, { key: k, high: 0, medium: 0, low: 0, total: 0 }]));
  for (const r of rows) {
    const k = bucket === "day" ? r.day : r.day.slice(0, 7);
    const p = map.get(k);
    if (!p) continue;
    p[r.sensitivity] += 1;
    p.total += 1;
  }
  return { bucket, points: keys.map((k) => map.get(k)!) };
}

export function buildAuditHub(input: {
  rows: readonly AuditRow[];
  period: { from: string; to: string };
  reviews?: ReadonlyMap<string, AuditReviewLike>;
}): AuditHubReport {
  const reviews = input.reviews ?? new Map<string, AuditReviewLike>();
  const rows = filterAuditRows(input.rows, { period: input.period });

  const bySensitivity: Record<AuditSensitivity, number> = { high: 0, medium: 0, low: 0 };
  const byModule = Object.fromEntries(AUDIT_MODULES.map((m) => [m, 0])) as Record<AuditModule, number>;
  const byKind: Record<AuditActionKind, number> = { create: 0, update: 0, delete: 0, status: 0, financial: 0, stock: 0, pricing: 0, other: 0 };
  const coverage = new Map<AnnexOperation, { count: number; lastAt: string | null }>(
    ANNEX_OPERATIONS.map((op) => [op, { count: 0, lastAt: null }]),
  );
  const actors = new Map<string, AuditActorRow>();
  const records = new Map<string, AuditRecordRow>();
  let withDiff = 0;
  let reviewed = 0;
  let flagged = 0;
  const reviewQueue: AuditRow[] = [];

  for (const r of rows) {
    const e = r.event;
    bySensitivity[r.sensitivity] += 1;
    byModule[r.module] += 1;
    byKind[r.kind] += 1;
    if (r.hasDiff) withDiff += 1;
    for (const op of r.operations) {
      const c = coverage.get(op)!;
      c.count += 1;
      if (!c.lastAt || e.createdAt > c.lastAt) c.lastAt = e.createdAt;
    }
    const rv = reviews.get(e.id);
    if (rv?.status === "reviewed") reviewed += 1;
    if (rv?.status === "flagged") flagged += 1;
    if (r.sensitivity === "high" && !rv) reviewQueue.push(r);

    const actorId = e.actorUserId || "unknown";
    const a = actors.get(actorId) ?? {
      actorId,
      nameEn: e.actorNameEn,
      nameAr: e.actorNameAr,
      roleEn: e.actorRoleEn,
      roleAr: e.actorRoleAr,
      events: 0,
      sensitive: 0,
      lastAt: e.createdAt,
    };
    a.events += 1;
    if (r.sensitivity === "high") a.sensitive += 1;
    if (e.createdAt > a.lastAt) a.lastAt = e.createdAt;
    actors.set(actorId, a);

    if (e.entityId) {
      const key = `${e.entityType}\u0000${e.entityId}`;
      const rec = records.get(key) ?? {
        entityType: e.entityType,
        entityId: e.entityId,
        events: 0,
        sensitive: 0,
        lastAt: e.createdAt,
        lastEventId: e.id,
      };
      rec.events += 1;
      if (r.sensitivity === "high") rec.sensitive += 1;
      if (e.createdAt >= rec.lastAt) {
        rec.lastAt = e.createdAt;
        rec.lastEventId = e.id;
      }
      records.set(key, rec);
    }
  }

  const { bucket, points } = buildAuditTrend(rows, input.period);

  return {
    totals: {
      events: rows.length,
      sensitive: bySensitivity.high,
      deletions: byKind.delete,
      withDiff,
      actors: actors.size,
      records: records.size,
      reviewed,
      flagged,
      pendingSensitive: reviewQueue.length,
    },
    bySensitivity,
    byModule,
    byKind,
    coverage: ANNEX_OPERATIONS.map((op) => ({ op, ...coverage.get(op)! })),
    trend: points,
    trendBucket: bucket,
    actors: [...actors.values()].sort((a, b) => b.events - a.events || b.lastAt.localeCompare(a.lastAt)),
    hotRecords: [...records.values()]
      .filter((r) => r.events > 1 || r.sensitive > 0)
      .sort((a, b) => b.sensitive - a.sensitive || b.events - a.events || b.lastAt.localeCompare(a.lastAt))
      .slice(0, 6),
    reviewQueue: reviewQueue.slice(0, 6),
  };
}

/** Earliest event day — lets "all time" start where the log starts. */
export function auditFirstDay(rows: readonly AuditRow[], fallback: string): string {
  let min = fallback;
  for (const r of rows) if (r.day < min) min = r.day;
  return min;
}

/* ─────────────────────────── Diffs ─────────────────────────── */

export type DiffChange = "added" | "removed" | "changed" | "same";

export interface AuditDiffRow {
  field: string;
  before: string | null;
  after: string | null;
  change: DiffChange;
}

export interface AuditDiff {
  /** Both sides parsed as JSON objects → field rows. */
  structured: boolean;
  rows: AuditDiffRow[];
  rawBefore: string | null;
  rawAfter: string | null;
}

function parseObject(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function flatten(obj: Record<string, unknown>, prefix = "", out: Record<string, string> = {}): Record<string, string> {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) flatten(v as Record<string, unknown>, key, out);
    else out[key] = Array.isArray(v) ? v.map((x) => (typeof x === "object" ? JSON.stringify(x) : String(x))).join(", ") : v == null ? "" : String(v);
  }
  return out;
}

export function diffAuditSnapshots(before: string | null, after: string | null): AuditDiff {
  const b = parseObject(before);
  const a = parseObject(after);
  const structured = (before == null || b != null) && (after == null || a != null) && (b != null || a != null);
  if (!structured) return { structured: false, rows: [], rawBefore: before, rawAfter: after };
  const fb = b ? flatten(b) : {};
  const fa = a ? flatten(a) : {};
  const keys = [...new Set([...Object.keys(fb), ...Object.keys(fa)])];
  const rows: AuditDiffRow[] = keys.map((field) => {
    const has0 = field in fb;
    const has1 = field in fa;
    const v0 = has0 ? fb[field]! : null;
    const v1 = has1 ? fa[field]! : null;
    const change: DiffChange = !has0 ? "added" : !has1 ? "removed" : v0 === v1 ? "same" : "changed";
    return { field, before: v0, after: v1, change };
  });
  const order: Record<DiffChange, number> = { changed: 0, added: 1, removed: 2, same: 3 };
  rows.sort((x, y) => order[x.change] - order[y.change]);
  return { structured: true, rows, rawBefore: before, rawAfter: after };
}

/* ─────────────────────────── Record page ─────────────────────────── */

export interface AuditEventRecord {
  row: AuditRow;
  diff: AuditDiff;
  /** Every event on the same record, newest first (includes this one). */
  trail: AuditRow[];
  /** Same actor, ±30 minutes, other records — the session context. */
  sessionContext: AuditRow[];
  previousId: string | null;
  nextId: string | null;
  actorTotals: { events: number; sensitive: number };
}

const SESSION_WINDOW_MS = 30 * 60_000;

export function buildAuditEventRecord(rows: readonly AuditRow[], eventId: string): AuditEventRecord | null {
  const idx = rows.findIndex((r) => r.event.id === eventId);
  if (idx < 0) return null;
  const row = rows[idx]!;
  const e = row.event;
  const t = Date.parse(e.createdAt);
  const trail = e.entityId ? rows.filter((r) => r.event.entityType === e.entityType && r.event.entityId === e.entityId) : [row];
  const sessionContext = rows
    .filter(
      (r) =>
        r.event.id !== e.id &&
        r.event.actorUserId === e.actorUserId &&
        !(r.event.entityType === e.entityType && r.event.entityId === e.entityId) &&
        Math.abs(Date.parse(r.event.createdAt) - t) <= SESSION_WINDOW_MS,
    )
    .slice(0, 8);
  const actorRows = rows.filter((r) => r.event.actorUserId === e.actorUserId);
  return {
    row,
    diff: diffAuditSnapshots(e.detailBefore, e.detailAfter),
    trail,
    sessionContext,
    // rows are newest first: "previous" in time is the next index.
    previousId: rows[idx + 1]?.event.id ?? null,
    nextId: idx > 0 ? rows[idx - 1]!.event.id : null,
    actorTotals: { events: actorRows.length, sensitive: actorRows.filter((r) => r.sensitivity === "high").length },
  };
}
