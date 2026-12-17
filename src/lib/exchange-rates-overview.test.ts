import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  attributeEntryToRate,
  buildExchangeRatesHub,
  buildRateRows,
  currentApprovedRate,
  groupRepricingRuns,
  priceChangesForRate,
  priceListAlignment,
  sortRatesChrono,
  validateRateForm,
} from "@/lib/exchange-rates-overview";
import type { CatalogItem } from "@/types/catalog";
import type { ExchangeRateRecord } from "@/types/exchange-rate";
import type { PriceHistoryEntry, PriceList } from "@/types/pricing";

function rate(id: string, egpPerUsd: number, effectiveDate: string, createdAt = `${effectiveDate}T09:00:00.000Z`): ExchangeRateRecord {
  return {
    id,
    egpPerUsd,
    effectiveDate,
    source: "manual",
    notes: "",
    createdAt,
    createdByUserId: "u1",
    createdByNameEn: "Ahmed",
    createdByNameAr: "أحمد",
  };
}

function entry(id: string, at: string, fx: number | null, extra: Partial<PriceHistoryEntry> = {}): PriceHistoryEntry {
  return {
    id,
    at,
    priceListId: "pl-002",
    priceListCode: "PL-EGP",
    itemId: `item-${id}`,
    itemCode: `IT-${id}`,
    previousPrice: 100,
    newPrice: 110,
    currency: "EGP",
    previousFxEgpPerUsd: fx,
    newFxEgpPerUsd: fx,
    effectiveFrom: at.slice(0, 10),
    effectiveTo: null,
    source: "auto_reprice",
    sourceRef: "ar-002",
    summaryEn: "",
    summaryAr: "",
    userId: "u1",
    userNameEn: "Ahmed",
    userNameAr: "أحمد",
    ...extra,
  };
}

const RATES = [
  rate("fx-a", 48.2, "2026-01-01"),
  rate("fx-b", 49, "2026-03-01"),
  rate("fx-c", 50.5, "2026-06-01"),
  rate("fx-future", 51, "2027-01-01", "2026-12-10T10:00:00.000Z"),
];
const TODAY = "2026-12-12";

describe("exchange-rates-overview", () => {
  it("picks the approved rate as of today, ignoring scheduled rates", () => {
    assert.equal(currentApprovedRate(RATES, TODAY)?.id, "fx-c");
    assert.equal(currentApprovedRate(RATES, "2026-02-15")?.id, "fx-a");
    assert.equal(currentApprovedRate(RATES, "2025-12-01"), null);
  });

  it("breaks same-day ties by recording time", () => {
    const tie = [rate("fx-1", 50, "2026-06-01", "2026-06-01T08:00:00.000Z"), rate("fx-2", 50.2, "2026-06-01", "2026-06-01T11:00:00.000Z")];
    assert.equal(currentApprovedRate(tie, TODAY)?.id, "fx-2");
    assert.deepEqual(sortRatesChrono([...tie].reverse()).map((r) => r.id), ["fx-1", "fx-2"]);
  });

  it("attributes price changes to the rate in force with the stamped value (TA-28-06)", () => {
    const chrono = sortRatesChrono(RATES);
    assert.equal(attributeEntryToRate(chrono, entry("1", "2026-04-10T10:00:00.000Z", 49))?.id, "fx-b");
    // Value mismatch with in-force rate → latest earlier rate with that value.
    assert.equal(attributeEntryToRate(chrono, entry("2", "2026-07-10T10:00:00.000Z", 49))?.id, "fx-b");
    assert.equal(attributeEntryToRate(chrono, entry("3", "2026-07-10T10:00:00.000Z", 47))?.id, undefined);
    assert.equal(attributeEntryToRate(chrono, entry("4", "2026-07-10T10:00:00.000Z", null)), null);
  });

  it("builds rows with status, change, days in force and lock reasons", () => {
    const history = [entry("1", "2026-07-01T10:00:00.000Z", 50.5), entry("2", "2026-07-01T10:00:00.500Z", 50.5)];
    const rows = buildRateRows({ rates: RATES, history, today: TODAY });
    const byId = new Map(rows.map((r) => [r.rate.id, r]));
    assert.deepEqual(rows.map((r) => r.rate.id), ["fx-future", "fx-c", "fx-b", "fx-a"]);
    assert.equal(byId.get("fx-c")!.status, "current");
    assert.equal(byId.get("fx-future")!.status, "scheduled");
    assert.equal(byId.get("fx-a")!.status, "superseded");
    assert.equal(byId.get("fx-a")!.movement, "first");
    assert.equal(byId.get("fx-b")!.movement, "up");
    assert.equal(byId.get("fx-b")!.daysInForce, 92);
    assert.equal(byId.get("fx-future")!.daysInForce, null);
    assert.equal(byId.get("fx-c")!.usage.priceChanges, 2);
    assert.equal(byId.get("fx-c")!.usage.runs, 1);
    assert.equal(byId.get("fx-c")!.lockReason, "used");
    assert.equal(byId.get("fx-b")!.lockReason, "superseded");
    assert.equal(byId.get("fx-future")!.lockReason, null);
    assert.equal(priceChangesForRate("fx-c", RATES, history).length, 2);
  });

  it("locks a rate whose value was synced into catalog prices", () => {
    const items = [{ exchangeRate: 50.5, priceUpdatedAt: "2026-06-02T00:00:00.000Z", status: "active" } as CatalogItem];
    const rows = buildRateRows({ rates: RATES, history: [], items, today: TODAY });
    assert.equal(rows.find((r) => r.rate.id === "fx-c")!.lockReason, "catalog");
  });

  it("groups one action's writes into a single repricing run", () => {
    const runs = groupRepricingRuns(
      [
        entry("1", "2026-07-01T10:00:00.000Z", 50.5),
        entry("2", "2026-07-01T10:00:00.900Z", 50.5),
        entry("3", "2026-08-01T10:00:00.000Z", 50.5, { source: "bulk_update", sourceRef: "bp-1" }),
      ],
      RATES,
    );
    assert.equal(runs.length, 2);
    assert.equal(runs[0]!.source, "bulk_update");
    assert.equal(runs[1]!.entries.length, 2);
    assert.equal(runs[1]!.rateId, "fx-c");
  });

  it("builds the period hub with opening rate, trend and movement", () => {
    const hub = buildExchangeRatesHub({ rates: RATES, history: [], from: "2026-02-01", to: "2026-12-31", today: TODAY });
    assert.deepEqual(hub.periodRows.map((r) => r.rate.id), ["fx-c", "fx-b"]);
    assert.equal(hub.current?.rate.id, "fx-c");
    assert.deepEqual(hub.trend.map((p) => [p.date, p.rate]), [
      ["2026-02-01", 48.2],
      ["2026-03-01", 49],
      ["2026-06-01", 50.5],
      [TODAY, 50.5],
    ]);
    assert.equal(hub.movement.up, 2);
    assert.equal(Math.round(hub.movement.netChange! * 100) / 100, 2.3);
    assert.equal(hub.movement.largest?.rate.id, "fx-c");
    assert.equal(hub.scheduled.length, 1);
  });

  it("measures price-list alignment against the current rate", () => {
    const lists = [
      {
        id: "pl-1",
        code: "PL-1",
        status: "active",
        items: [
          { itemId: "a", price: 1, currency: "EGP", effectiveFrom: "2026-01-01", effectiveTo: null, fxEgpPerUsd: 50.5 },
          { itemId: "b", price: 1, currency: "EGP", effectiveFrom: "2026-01-01", effectiveTo: null, fxEgpPerUsd: 49 },
          { itemId: "c", price: 1, currency: "USD", effectiveFrom: "2026-01-01", effectiveTo: null },
        ],
      },
      { id: "pl-2", code: "PL-2", status: "inactive", items: [{ itemId: "d", price: 1, currency: "EGP", effectiveFrom: "2026-01-01", effectiveTo: null, fxEgpPerUsd: 40 }] },
    ] as unknown as PriceList[];
    const stats = priceListAlignment(lists, [], RATES[2]!);
    assert.deepEqual([stats.aligned, stats.stale, stats.unknown, stats.total], [1, 1, 1, 3]);
    assert.equal(stats.staleLines[0]!.itemId, "b");
  });

  it("validates the rate form and flags duplicates", () => {
    assert.equal(validateRateForm({ egpPerUsd: "", effectiveDate: "2026-12-12", notes: "" }, RATES).egpPerUsd, "required");
    assert.equal(validateRateForm({ egpPerUsd: "4x", effectiveDate: "2026-12-12", notes: "" }, RATES).egpPerUsd, "invalid");
    assert.equal(validateRateForm({ egpPerUsd: "0", effectiveDate: "2026-12-12", notes: "" }, RATES).egpPerUsd, "range");
    assert.equal(validateRateForm({ egpPerUsd: "49", effectiveDate: "2026-03-01", notes: "" }, RATES).duplicate, true);
    assert.equal(validateRateForm({ egpPerUsd: "49", effectiveDate: "2026-03-01", notes: "" }, RATES, "fx-b").duplicate, undefined);
    assert.deepEqual(validateRateForm({ egpPerUsd: "50,75", effectiveDate: "2026-12-12", notes: "" }, RATES), {});
  });
});
