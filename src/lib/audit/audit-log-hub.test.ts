import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { ActivityActorSnapshot } from "@/lib/activity-actor";
import {
  buildAuditEventRecord,
  buildAuditHub,
  buildAuditRows,
  diffAuditSnapshots,
  filterAuditRows,
  type AuditReviewLike,
} from "@/lib/audit/audit-log-hub";
import { annexOperationsOf, auditModuleOf, auditRecordHref, auditSensitivity } from "@/lib/audit/audit-taxonomy";
import type { ClientActivityEvent } from "@/lib/client-activity-store";
import type { SupplierAuditEvent } from "@/lib/suppliers/supplier-audit";

const SESSION: ActivityActorSnapshot = {
  userId: "u-1",
  nameEn: "Ahmed",
  nameAr: "أحمد",
  roleEn: "Admin",
  roleAr: "مدير",
  email: "a@example.test",
};

let seq = 0;
function ev(p: Partial<ClientActivityEvent>): ClientActivityEvent {
  seq += 1;
  return {
    id: p.id ?? `act-${String(seq).padStart(4, "0")}`,
    entityType: "item",
    entityId: "itm-1",
    action: "update",
    summaryEn: "x",
    summaryAr: "x",
    createdAt: "2026-12-10T10:00:00.000Z",
    actorUserId: SESSION.userId,
    actorNameEn: SESSION.nameEn,
    actorNameAr: SESSION.nameAr,
    actorRoleEn: SESSION.roleEn,
    actorRoleAr: SESSION.roleAr,
    actorEmail: SESSION.email,
    detailBefore: null,
    detailAfter: null,
    ipAddress: null,
    ...p,
  };
}

describe("audit taxonomy (Annex 01 §34)", () => {
  it("maps entity types to modules", () => {
    assert.equal(auditModuleOf("sales-invoice"), "sales");
    assert.equal(auditModuleOf("exchange-rate"), "pricing");
    assert.equal(auditModuleOf("user"), "governance");
    assert.equal(auditModuleOf("supplier.document"), "purchasing");
    assert.equal(auditModuleOf("something-new"), "system");
  });

  it("classifies §34 operations", () => {
    assert.deepEqual(annexOperationsOf({ entityType: "exchange-rate", action: "create" }), ["record_create", "fx_change"]);
    assert.ok(annexOperationsOf({ entityType: "sales-invoice", action: "cancel" }).includes("invoice_cancel"));
    assert.ok(annexOperationsOf({ entityType: "user", action: "update" }).includes("permissions_change"));
    assert.ok(annexOperationsOf({ entityType: "supplier", action: "supplier.update" }).includes("supplier_change"));
    assert.ok(annexOperationsOf({ entityType: "stock-transfer", action: "transfer" }).includes("stock_transfer"));
    assert.ok(annexOperationsOf({ entityType: "bulk_price_update", action: "apply" }).includes("bulk_price"));
  });

  it("rates deletions, prices, FX and permissions as high sensitivity", () => {
    assert.equal(auditSensitivity({ entityType: "customer", action: "delete" }), "high");
    assert.equal(auditSensitivity({ entityType: "exchange-rate", action: "create" }), "high");
    assert.equal(auditSensitivity({ entityType: "user", action: "update" }), "high");
    assert.equal(auditSensitivity({ entityType: "customer", action: "update" }), "medium");
    assert.equal(auditSensitivity({ entityType: "item", action: "pdf" }), "low");
  });

  it("links records by stable id, items by code", () => {
    assert.equal(auditRecordHref("customer", "CUS-1"), "/customers/CUS-1");
    assert.equal(auditRecordHref("item", "itm-1", { itemCodeById: () => "AM-100" }), "/items/AM-100");
    assert.equal(auditRecordHref("item", "itm-1"), null);
    assert.equal(auditRecordHref("exchange-rate", "fx-1"), "/exchange-rates");
  });
});

describe("audit rows + hub", () => {
  const supplier: SupplierAuditEvent = {
    id: "saud-1",
    at: "2026-12-11T09:00:00.000Z",
    action: "supplier.deactivate",
    supplierId: "SUP-1",
    actor: "u-1",
    meta: { code: "S-01", previousStatus: "active", nextStatus: "inactive" },
  };
  const activity = [
    ev({ id: "a1", entityType: "exchange-rate", entityId: "fx-1", action: "create", createdAt: "2026-12-09T08:00:00.000Z", detailBefore: '{"egpPerUsd":50}', detailAfter: '{"egpPerUsd":51}' }),
    ev({ id: "a2", entityType: "customer", entityId: "CUS-1", action: "update", createdAt: "2026-12-10T08:00:00.000Z" }),
    ev({ id: "a3", entityType: "customer", entityId: "CUS-1", action: "delete", createdAt: "2026-12-10T08:10:00.000Z" }),
    ev({ id: "a4", entityType: "item", entityId: "itm-1", action: "create", createdAt: "2026-10-01T08:00:00.000Z", actorUserId: "u-2", actorNameEn: "Mona" }),
  ];
  const rows = buildAuditRows(activity, [supplier], SESSION);

  it("merges supplier audit with session actor names, newest first", () => {
    assert.equal(rows.length, 5);
    assert.equal(rows[0]!.event.id, "saud-1");
    assert.equal(rows[0]!.event.actorNameEn, "Ahmed");
    assert.equal(rows[0]!.sensitivity, "high");
    assert.ok(rows[0]!.operations.includes("supplier_change"));
  });

  it("computes KPIs, coverage and the review queue for the period", () => {
    const reviews = new Map<string, AuditReviewLike>([["a1", { eventId: "a1", status: "reviewed" }]]);
    const hub = buildAuditHub({ rows, period: { from: "2026-12-01", to: "2026-12-31" }, reviews });
    assert.equal(hub.totals.events, 4);
    assert.equal(hub.totals.deletions, 2); // customer delete + supplier deactivate
    assert.equal(hub.totals.reviewed, 1);
    assert.equal(hub.totals.withDiff, 2);
    assert.equal(hub.trendBucket, "day");
    assert.equal(hub.trend.reduce((s, p) => s + p.total, 0), 4);
    assert.equal(hub.coverage.find((c) => c.op === "fx_change")!.count, 1);
    assert.ok(!hub.reviewQueue.some((r) => r.event.id === "a1"));
    assert.equal(hub.hotRecords[0]!.entityId, "CUS-1");
  });

  it("filters by module, sensitivity, actor, review and text", () => {
    const reviews = new Map<string, AuditReviewLike>([["a3", { eventId: "a3", status: "flagged" }]]);
    assert.equal(filterAuditRows(rows, { module: "sales" }).length, 2);
    assert.equal(filterAuditRows(rows, { actorId: "u-2" }).length, 1);
    assert.equal(filterAuditRows(rows, { review: "flagged" }, reviews).length, 1);
    assert.equal(filterAuditRows(rows, { review: "unreviewed" }, reviews).length, 4);
    assert.equal(filterAuditRows(rows, { query: "egpperusd" }).length, 1);
  });

  it("builds the record trail and neighbours", () => {
    const rec = buildAuditEventRecord(rows, "a3")!;
    assert.deepEqual(rec.trail.map((r) => r.event.id), ["a3", "a2"]);
    assert.equal(rec.nextId, "saud-1");
    assert.equal(rec.previousId, "a2");
    assert.equal(buildAuditEventRecord(rows, "missing"), null);
  });
});

describe("before / after diff", () => {
  it("diffs flat and nested JSON fields", () => {
    const d = diffAuditSnapshots('{"a":1,"b":{"c":"x"},"gone":true}', '{"a":2,"b":{"c":"x"},"new":"y"}');
    assert.equal(d.structured, true);
    const by = Object.fromEntries(d.rows.map((r) => [r.field, r.change]));
    assert.deepEqual(by, { a: "changed", new: "added", gone: "removed", "b.c": "same" });
    assert.equal(d.rows[0]!.field, "a");
  });

  it("handles a create (no before) and falls back to raw text", () => {
    assert.equal(diffAuditSnapshots(null, '{"x":1}').rows[0]!.change, "added");
    const raw = diffAuditSnapshots("plain text", null);
    assert.equal(raw.structured, false);
    assert.equal(raw.rawBefore, "plain text");
  });
});

describe("audit review store", () => {
  it("requires a note for follow-up / flagged and appends revisions", async () => {
    const map = new Map<string, string>();
    (globalThis as { localStorage?: Storage }).localStorage = {
      get length() {
        return map.size;
      },
      clear: () => map.clear(),
      getItem: (k: string) => map.get(k) ?? null,
      key: (i: number) => [...map.keys()][i] ?? null,
      removeItem: (k: string) => void map.delete(k),
      setItem: (k: string, v: string) => void map.set(k, v),
    } as Storage;
    const store = await import("@/lib/audit/audit-review-store");
    store.__resetAuditReviewsForTests();
    assert.throws(() => store.saveAuditReview({ eventId: "act-1", status: "flagged", note: "  " }), /note-required/);
    const first = store.saveAuditReview({ eventId: "act-1", status: "reviewed", note: "" });
    assert.equal(first.revisions.length, 1);
    const second = store.saveAuditReview({ eventId: "act-1", status: "flagged", note: "price looks wrong" });
    assert.equal(second.revisions.length, 2);
    assert.equal(second.status, "flagged");
    assert.equal(store.listAuditReviews().length, 1);
  });
});
