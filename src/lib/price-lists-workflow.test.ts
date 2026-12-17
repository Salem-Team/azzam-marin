import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetApprovalsStoreForTests,
  approveRequest,
  createApprovalRule,
  EMPTY_APPROVAL_RULE_FORM,
  getApprovalRequestById,
} from "@/lib/approvals-store";
import { __resetExchangeRatesStoreForTests, getLatestExchangeRate } from "@/lib/exchange-rates-store";
import { __resetItemsStoreForTests, listItems } from "@/lib/items-store";
import { __resetPriceHistoryStoreForTests, filterPriceHistory } from "@/lib/price-history-store";
import {
  __resetPriceListsStoreForTests,
  applyApprovedPriceChange,
  createPriceList,
  deletePriceList,
  getPriceListById,
  PriceListError,
  priceChangeGate,
  priceLineStatus,
  savePriceListLine,
  withdrawPendingPriceChange,
} from "@/lib/price-lists-store";
import { buildPriceListDetail, buildPriceListsHub, changePct, suggestPriceListCode } from "@/lib/price-lists-overview";

function ensureLocalStorage() {
  if (typeof globalThis.localStorage !== "undefined") {
    globalThis.localStorage.clear();
    return;
  }
  const map = new Map<string, string>();
  globalThis.localStorage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function addPriceRule(threshold: number | null) {
  return createApprovalRule({
    ...EMPTY_APPROVAL_RULE_FORM,
    code: `PRC-${threshold ?? "ANY"}`,
    operationType: "selling_price_change",
    threshold,
    requiredRoleId: "manager",
    status: "active",
    effectiveDate: "2020-01-01",
  });
}

const reqErr = (code: string) => (err: unknown) => err instanceof PriceListError && err.code === code;

describe("price lists workflow (§27 / §31 / TA2-APW)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetPriceHistoryStoreForTests([]);
    __resetPriceListsStoreForTests();
    __resetExchangeRatesStoreForTests();
    __resetItemsStoreForTests();
    __resetApprovalsStoreForTests();
  });

  it("applies a manual change immediately when no approval rule matches and stamps FX + reason", () => {
    const res = savePriceListLine({
      listId: "pl-002",
      itemId: "item-001",
      price: 900,
      currency: "EGP",
      effectiveFrom: "2026-02-01",
      effectiveTo: null,
      reason: "Supplier increase",
    });
    assert.equal(res.kind, "applied");
    const line = getPriceListById("pl-002")!.items.find((i) => i.itemId === "item-001")!;
    assert.equal(line.price, 900);
    assert.equal(line.fxEgpPerUsd, getLatestExchangeRate()!.egpPerUsd);
    const [entry] = filterPriceHistory({ priceListId: "pl-002" });
    assert.equal(entry!.reason, "Supplier increase");
    assert.equal(entry!.previousPrice, 850);
  });

  it("holds a change above the rule threshold until approved, then applies it once", () => {
    addPriceRule(5);
    const gate = priceChangeGate(getPriceListById("pl-001")!, "item-001", 20, "USD");
    assert.equal(gate.status, "required");
    assert.throws(
      () =>
        savePriceListLine({ listId: "pl-001", itemId: "item-001", price: 20, currency: "USD", effectiveFrom: "2026-02-01", effectiveTo: null, reason: " " }),
      reqErr("reason-required"),
    );
    const res = savePriceListLine({
      listId: "pl-001",
      itemId: "item-001",
      price: 20,
      currency: "USD",
      effectiveFrom: "2026-02-01",
      effectiveTo: null,
      reason: "New season",
    });
    assert.equal(res.kind, "pending");
    if (res.kind !== "pending") return;
    // Current price stays in force.
    assert.equal(getPriceListById("pl-001")!.items.find((i) => i.itemId === "item-001")!.price, 17.5);
    assert.throws(() => applyApprovedPriceChange("pl-001", res.request.id), reqErr("not-approved"));
    assert.throws(
      () =>
        savePriceListLine({ listId: "pl-001", itemId: "item-001", price: 21, currency: "USD", effectiveFrom: "2026-02-01", effectiveTo: null, reason: "x" }),
      reqErr("line-pending"),
    );
    approveRequest(res.request.id);
    const list = applyApprovedPriceChange("pl-001", res.request.id);
    assert.equal(list.items.find((i) => i.itemId === "item-001")!.price, 20);
    assert.equal(list.pending?.length ?? 0, 0);
    const entry = filterPriceHistory({ priceListId: "pl-001" })[0]!;
    assert.equal(entry.sourceRef, res.request.id);
    assert.equal(entry.reason, "New season");
    assert.throws(() => applyApprovedPriceChange("pl-001", res.request.id), reqErr("pending-not-found"));
  });

  it("small changes under the threshold and new lines are not gated", () => {
    addPriceRule(10);
    assert.equal(priceChangeGate(getPriceListById("pl-001")!, "item-001", 18, "USD").status, "not_required");
    const other = listItems().find((i) => !getPriceListById("pl-001")!.items.some((l) => l.itemId === i.id))!;
    assert.equal(priceChangeGate(getPriceListById("pl-001")!, other.id, 99, "USD").status, "new_line");
  });

  it("withdrawing a held change cancels the open request", () => {
    addPriceRule(null);
    const res = savePriceListLine({ listId: "pl-001", itemId: "item-002", price: 50, currency: "USD", effectiveFrom: "2026-02-01", effectiveTo: null, reason: "r" });
    assert.equal(res.kind, "pending");
    if (res.kind !== "pending") return;
    withdrawPendingPriceChange("pl-001", res.request.id);
    assert.equal(getApprovalRequestById(res.request.id)!.status, "cancelled");
    assert.equal(getPriceListById("pl-001")!.pending?.length ?? 0, 0);
  });

  it("rejects end dates before start dates", () => {
    assert.throws(
      () => savePriceListLine({ listId: "pl-001", itemId: "item-001", price: 18, currency: "USD", effectiveFrom: "2026-03-01", effectiveTo: "2026-02-01", reason: "" }),
      reqErr("invalid-dates"),
    );
  });

  it("copies lines into a new list converting currency at the approved FX", () => {
    const fx = getLatestExchangeRate()!.egpPerUsd;
    const created = createPriceList({ code: "pl-copy", nameEn: "Copy", nameAr: "نسخة", currency: "EGP", status: "active", copyFromListId: "pl-001" });
    assert.equal(created.code, "PL-COPY");
    assert.equal(created.items.length, 2);
    const line = created.items.find((i) => i.itemId === "item-001")!;
    assert.equal(line.currency, "EGP");
    assert.equal(line.price, Math.round(17.5 * fx * 100) / 100);
    assert.equal(filterPriceHistory({ priceListId: created.id }).length, 2);
  });

  it("blocks deleting a priced list but allows deleting an empty one", () => {
    assert.throws(() => deletePriceList("pl-001"), reqErr("has-lines"));
    const empty = createPriceList({ code: "PL-EMPTY", nameEn: "Empty", nameAr: "فارغة", currency: "USD", status: "active" });
    deletePriceList(empty.id);
    assert.equal(getPriceListById(empty.id), undefined);
  });

  it("validates the default margin", () => {
    assert.throws(
      () => createPriceList({ code: "PL-M", nameEn: "M", nameAr: "م", currency: "USD", status: "active", basis: "margin_on_cost", defaultMarginPct: "-4" }),
      reqErr("invalid-margin"),
    );
  });

  it("line status follows effective dates", () => {
    assert.equal(priceLineStatus({ effectiveFrom: "2030-01-01", effectiveTo: null }, "2026-12-12"), "scheduled");
    assert.equal(priceLineStatus({ effectiveFrom: "2025-01-01", effectiveTo: "2026-01-01" }, "2026-12-12"), "expired");
    assert.equal(priceLineStatus({ effectiveFrom: "2025-01-01", effectiveTo: null }, "2026-12-12"), "active");
  });
});

describe("price lists overview", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetPriceHistoryStoreForTests([]);
    __resetPriceListsStoreForTests();
    __resetExchangeRatesStoreForTests();
    __resetItemsStoreForTests();
    __resetApprovalsStoreForTests();
  });

  it("computes coverage, currency mix and change stats", () => {
    savePriceListLine({ listId: "pl-001", itemId: "item-001", price: 19.25, currency: "USD", effectiveFrom: "2026-01-01", effectiveTo: null, reason: "" });
    const lists = [getPriceListById("pl-001")!, getPriceListById("pl-002")!];
    const items = listItems();
    const today = new Date().toISOString().slice(0, 10);
    const hub = buildPriceListsHub({
      lists,
      items,
      history: filterPriceHistory({}),
      requests: new Map(),
      fx: getLatestExchangeRate()!.egpPerUsd,
      window: { from: "2020-01-01", to: "2099-12-31" },
      today,
    });
    assert.equal(hub.listCount, 2);
    assert.equal(hub.lineCount, 3);
    assert.deepEqual(hub.currencyMix.map((m) => m.currency), ["USD", "EGP"]);
    assert.equal(hub.stats.up, 1);
    assert.equal(hub.stats.avgChangePct, changePct(17.5, 19.25));
    assert.ok(hub.coveragePct > 0 && hub.coveragePct <= 100);
    assert.equal(hub.unpriced.length + Math.round((hub.coveragePct / 100) * hub.activeItemCount), hub.activeItemCount);

    const detail = buildPriceListDetail({ list: lists[0]!, items, history: filterPriceHistory({}), fx: 50, today, window: { from: "2020-01-01", to: "2099-12-31" } });
    assert.equal(detail.rows.length, 2);
    assert.equal(detail.history.length, 1);
    assert.equal(detail.counts.active, 2);
  });

  it("suggests the next free code", () => {
    assert.equal(suggestPriceListCode(["PL-001", "pl-002"]), "PL-003");
  });
});
