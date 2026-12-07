import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetSmartAlertsStateForTests,
  acknowledgeSmartAlert,
  computeSmartAlerts,
  dismissSmartAlert,
  getAlertDisposition,
  listSmartAlertFeed,
  SMART_ALERT_INTERIM_THRESHOLDS,
} from "@/lib/smart-alerts";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  __resetItemsStoreForTests,
  createItem,
  updateItem,
  getItemById,
  listItems,
} from "@/lib/items-store";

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

function itemForm(overrides: Partial<typeof EMPTY_ITEM_FORM> = {}) {
  return {
    ...EMPTY_ITEM_FORM,
    itemCode: "ITM-ALERT-01",
    nameEn: "Alert Item",
    nameAr: "صنف تنبيه",
    manufacturer: "TestCo",
    countryCode: "EG",
    minStock: "10",
    costUsd: "5",
    sellUsd: "8",
    sellEgp: "400",
    ...overrides,
  };
}

describe("smart-alerts", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSmartAlertsStateForTests();
    __resetItemsStoreForTests([]);
  });

  it("documents interim thresholds for DEC-TA2-SAN-THR", () => {
    assert.ok(SMART_ALERT_INTERIM_THRESHOLDS.daysBeforeDue > 0);
  });

  it("generates low-stock alert from live catalog", () => {
    const item = createItem(itemForm({ minStock: "10" }));
    updateItem(item.id, itemForm({ minStock: "10", costUsd: "5" }));
    const record = getItemById(item.id)!;
    assert.ok(record.minStock === 10);
    const alerts = computeSmartAlerts("2099-01-01");
    const low = alerts.filter((a) => a.type === "low_stock");
    assert.ok(low.some((a) => a.key === `low_stock:${item.id}`));
    assert.ok(low[0]!.href.includes("ITM-ALERT-01"));
  });

  it("persists acknowledge without removing source data", () => {
    createItem(itemForm());
    const key = computeSmartAlerts("2099-01-01").find(
      (a) => a.type === "low_stock",
    )!.key;
    acknowledgeSmartAlert(key);
    assert.equal(getAlertDisposition(key), "acknowledged");
    assert.equal(listItems().length, 1);
    assert.ok(
      listSmartAlertFeed({ includeAcknowledged: false }).every(
        (a) => a.key !== key,
      ),
    );
  });

  it("persists dismiss", () => {
    createItem(itemForm());
    const key = computeSmartAlerts("2099-01-01")[0]!.key;
    dismissSmartAlert(key);
    assert.equal(getAlertDisposition(key), "dismissed");
    assert.equal(
      listSmartAlertFeed().filter((a) => a.key === key).length,
      0,
    );
  });
});