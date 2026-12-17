import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildPriceHistoryEntryDetail,
  buildPriceHistoryHub,
  buildRateChanges,
  classifyPriceChange,
  filterPriceHistoryEntries,
  findRateRecord,
  hasFxChange,
  isFxDriven,
  priceChangePct,
  productDay,
} from "@/lib/price-history-overview";
import type { ExchangeRateRecord } from "@/types/exchange-rate";
import type { PriceHistoryEntry } from "@/types/pricing";

function entry(p: Partial<PriceHistoryEntry> & Pick<PriceHistoryEntry, "id" | "at">): PriceHistoryEntry {
  return {
    priceListId: "pl-1",
    priceListCode: "PL-RETAIL",
    itemId: "itm-1",
    itemCode: "ITM-1",
    previousPrice: 100,
    newPrice: 110,
    currency: "USD",
    previousFxEgpPerUsd: 48,
    newFxEgpPerUsd: 48,
    effectiveFrom: p.at.slice(0, 10),
    effectiveTo: null,
    source: "price_list_manual",
    sourceRef: null,
    reason: null,
    summaryEn: "Price set",
    summaryAr: "تعيين سعر",
    userId: "u-1",
    userNameEn: "Admin",
    userNameAr: "المدير",
    ...p,
  };
}

function rate(id: string, egpPerUsd: number, effectiveDate: string): ExchangeRateRecord {
  return {
    id,
    egpPerUsd,
    effectiveDate,
    source: "manual",
    notes: "",
    createdAt: `${effectiveDate}T09:00:00.000Z`,
    createdByUserId: "u-1",
    createdByNameEn: "Admin",
    createdByNameAr: "المدير",
  };
}

describe("price-history-overview", () => {
  it("classifies change kinds from stored values", () => {
    assert.equal(classifyPriceChange(entry({ id: "a", at: "2026-03-01T10:00:00.000Z" })), "increase");
    assert.equal(classifyPriceChange(entry({ id: "b", at: "2026-03-01T10:00:00.000Z", newPrice: 90 })), "decrease");
    assert.equal(classifyPriceChange(entry({ id: "c", at: "2026-03-01T10:00:00.000Z", previousPrice: null })), "new");
    assert.equal(classifyPriceChange(entry({ id: "d", at: "2026-03-01T10:00:00.000Z", newPrice: 100 })), "unchanged");
    assert.equal(
      classifyPriceChange(entry({ id: "e", at: "2026-03-01T10:00:00.000Z", newPrice: 100, summaryEn: "Removed ITM-1 from PL" })),
      "removed",
    );
  });

  it("computes % change and FX movement", () => {
    assert.equal(priceChangePct(entry({ id: "a", at: "2026-03-01T10:00:00.000Z" })), 10);
    assert.equal(priceChangePct(entry({ id: "a", at: "2026-03-01T10:00:00.000Z", previousPrice: null })), null);
    const fx = entry({ id: "f", at: "2026-03-01T10:00:00.000Z", newFxEgpPerUsd: 50 });
    assert.equal(hasFxChange(fx), true);
    assert.equal(isFxDriven(fx), true);
    const rule = entry({ id: "g", at: "2026-03-01T10:00:00.000Z", source: "auto_reprice", sourceRef: "ar-001" });
    assert.equal(isFxDriven(rule), false);
    assert.equal(isFxDriven(rule, new Set(["ar-001"])), true);
  });

  it("buckets by product-timezone day", () => {
    // 23:30 UTC is already the next day in Cairo.
    assert.equal(productDay("2026-03-01T23:30:00.000Z"), "2026-03-02");
  });

  it("filters and sorts newest first", () => {
    const rows = [
      entry({ id: "a", at: "2026-03-01T10:00:00.000Z" }),
      entry({ id: "b", at: "2026-03-05T10:00:00.000Z", source: "bulk_update", sourceRef: "bpu-1", userId: "u-2" }),
      entry({ id: "c", at: "2026-04-05T10:00:00.000Z", currency: "EGP" }),
    ];
    assert.deepEqual(
      filterPriceHistoryEntries(rows, { from: "2026-03-01", to: "2026-03-31" }).map((r) => r.id),
      ["b", "a"],
    );
    assert.deepEqual(filterPriceHistoryEntries(rows, { source: "bulk_update" }).map((r) => r.id), ["b"]);
    assert.deepEqual(filterPriceHistoryEntries(rows, { userId: "u-2" }).map((r) => r.id), ["b"]);
    assert.deepEqual(filterPriceHistoryEntries(rows, { currency: "EGP" }).map((r) => r.id), ["c"]);
    assert.deepEqual(filterPriceHistoryEntries(rows, { kind: "increase" }).length, 3);
  });

  it("builds hub KPIs, source mix, trend and jobs", () => {
    const rows = [
      entry({ id: "a", at: "2026-03-01T10:00:00.000Z", reason: "Supplier increase" }),
      entry({ id: "b", at: "2026-03-02T10:00:00.000Z", itemId: "itm-2", newPrice: 80, source: "bulk_update", sourceRef: "bpu-1" }),
      entry({ id: "c", at: "2026-03-02T10:00:01.000Z", itemId: "itm-3", newPrice: 120, source: "bulk_update", sourceRef: "bpu-1", userId: "u-2", userNameEn: "Sara" }),
      entry({ id: "d", at: "2026-03-03T10:00:00.000Z", previousPrice: null, newFxEgpPerUsd: 50 }),
    ];
    const hub = buildPriceHistoryHub(rows, { from: "2026-03-01", to: "2026-03-31" });
    assert.equal(hub.kinds.increase, 2);
    assert.equal(hub.kinds.decrease, 1);
    assert.equal(hub.kinds.new, 1);
    assert.equal(hub.itemCount, 3);
    assert.equal(hub.users.length, 2);
    assert.equal(hub.users[0]!.userId, "u-1");
    assert.equal(hub.fxDriven, 1);
    assert.equal(hub.withReason, 1);
    assert.equal(hub.trend.bucket, "day");
    assert.equal(hub.trend.points.length, 31);
    assert.equal(hub.trend.points[1]!.bulk_update, 2);
    assert.deepEqual(
      hub.sourceMix.map((s) => [s.source, s.count]),
      [
        ["price_list_manual", 2],
        ["bulk_update", 2],
      ],
    );
    assert.equal(hub.jobs.length, 1);
    assert.equal(hub.jobs[0]!.itemCount, 2);
    assert.equal(hub.topMovers[0]!.id, "b");
    assert.ok(Math.abs(hub.avgChangePct! - (10 - 20 + 20) / 3) < 1e-9);
  });

  it("builds an entry detail with timeline and job siblings", () => {
    const rows = [
      entry({ id: "a", at: "2026-03-01T10:00:00.000Z", previousPrice: null, newPrice: 100 }),
      entry({ id: "b", at: "2026-03-02T10:00:00.000Z", source: "bulk_update", sourceRef: "bpu-1" }),
      entry({ id: "c", at: "2026-03-02T10:00:00.000Z", itemId: "itm-2", source: "bulk_update", sourceRef: "bpu-1" }),
      entry({ id: "d", at: "2026-03-04T10:00:00.000Z", priceListId: "pl-2" }),
    ];
    const d = buildPriceHistoryEntryDetail(rows, "b")!;
    assert.deepEqual(d.timeline.map((r) => r.id), ["a", "b"]);
    assert.equal(d.timelineIndex, 1);
    assert.deepEqual(d.siblings.map((r) => r.id).sort(), ["b", "c"]);
    assert.equal(buildPriceHistoryEntryDetail(rows, "a")!.siblings.length, 1);
    assert.equal(buildPriceHistoryEntryDetail(rows, "zzz"), null);
  });

  it("lists rate changes in the window and resolves rate records", () => {
    const rates = [rate("fx-1", 48, "2026-02-01"), rate("fx-2", 50, "2026-03-10"), rate("fx-3", 49, "2026-05-01")];
    const rows = [entry({ id: "a", at: "2026-03-10T10:00:00.000Z", newFxEgpPerUsd: 50 })];
    const changes = buildRateChanges(rates, { from: "2026-03-01", to: "2026-03-31" }, rows);
    assert.equal(changes.length, 1);
    assert.equal(changes[0]!.rate.id, "fx-2");
    assert.ok(Math.abs(changes[0]!.changePct! - (2 / 48) * 100) < 1e-9);
    assert.equal(changes[0]!.linkedEntries, 1);
    assert.equal(findRateRecord(rates, 50, "2026-03-15")?.id, "fx-2");
    assert.equal(findRateRecord(rates, 50, "2026-03-01"), null);
    assert.equal(findRateRecord(rates, null, "2026-03-15"), null);
  });
});
