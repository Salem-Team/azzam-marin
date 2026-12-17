import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  createAlertRule,
  EMPTY_ALERT_RULE_FORM,
  getAlertRuleById,
  listAlertRules,
  ruleFormValues,
  setAlertRuleStatus,
  updateAlertRule,
} from "@/lib/alert-rules-store";
import {
  __resetSmartAlertsStateForTests,
  acknowledgeSmartAlert,
  refreshSmartAlerts,
  reopenSmartAlert,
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

  it("seeds one interim default rule per type/scope", () => {
    const rules = listAlertRules();
    assert.equal(rules.length, 6);
    assert.ok(rules.some((r) => r.type === "cheque_due"), "TA3-CHQ-04 default rule");
    assert.ok(rules.every((r) => r.status === "active"));
    const apDue = rules.find((r) => r.type === "due_invoice" && r.scope === "purchase")!;
    assert.equal(apDue.leadDays, SMART_ALERT_INTERIM_THRESHOLDS.daysBeforeDue);
  });

  it("rejects a second active rule for the same type/scope", () => {
    assert.throws(
      () => createAlertRule({ ...EMPTY_ALERT_RULE_FORM, nameEn: "Dup", nameAr: "مكرر", type: "low_stock", scope: "all" }),
      /duplicate-active/,
    );
    const inactive = createAlertRule({ ...EMPTY_ALERT_RULE_FORM, nameEn: "Spare", nameAr: "احتياطي", type: "low_stock", scope: "all", status: "inactive" });
    assert.equal(inactive.status, "inactive");
  });

  it("validates critical days against grace days", () => {
    const ar = listAlertRules().find((r) => r.type === "overdue_ar")!;
    assert.throws(
      () => updateAlertRule(ar.id, { ...ruleFormValues(ar), graceDays: 10, criticalDays: 5 }),
      /critical-before-grace/,
    );
  });

  it("deactivating a rule stops its alerts; out_only mode filters low stock", () => {
    createItem(itemForm({ minStock: "10" }));
    assert.ok(computeSmartAlerts("2099-01-01").some((a) => a.type === "low_stock"));
    const stock = listAlertRules().find((r) => r.type === "low_stock")!;
    updateAlertRule(stock.id, { ...ruleFormValues(stock), stockMode: "out_only" });
    const out = computeSmartAlerts("2099-01-01").filter((a) => a.type === "low_stock");
    assert.ok(out.every((a) => a.severity === "critical"));
    setAlertRuleStatus(stock.id, "inactive");
    assert.equal(getAlertRuleById(stock.id)!.status, "inactive");
    assert.equal(computeSmartAlerts("2099-01-01").filter((a) => a.type === "low_stock").length, 0);
  });

  it("keeps first-detected time and records a stamped history", () => {
    createItem(itemForm());
    const first = refreshSmartAlerts("2099-01-01");
    const row = first.rows.find((r) => r.type === "low_stock")!;
    assert.equal(row.history[0]!.action, "detected");
    assert.equal(row.history[0]!.actor, null);
    acknowledgeSmartAlert(row.key, "Ordered from supplier");
    reopenSmartAlert(row.key);
    const again = refreshSmartAlerts("2099-01-01").rows.find((r) => r.key === row.key)!;
    assert.equal(again.firstSeenAt, row.firstSeenAt);
    assert.equal(again.status, "open");
    const ack = again.history.find((e) => e.action === "acknowledged")!;
    assert.ok(ack.actor?.userId);
    assert.equal(ack.note, "Ordered from supplier");
    assert.ok(/T\d{2}:\d{2}:\d{2}/.test(ack.at));
  });

  it("marks cleared conditions as resolved without deleting history", () => {
    createItem(itemForm());
    const key = refreshSmartAlerts("2099-01-01").rows.find((r) => r.type === "low_stock")!.key;
    const stock = listAlertRules().find((r) => r.type === "low_stock")!;
    setAlertRuleStatus(stock.id, "inactive");
    const resolved = refreshSmartAlerts("2099-01-01").rows.find((r) => r.key === key)!;
    assert.equal(resolved.status, "resolved");
    assert.ok(resolved.resolvedAt);
    assert.equal(resolved.history.at(-1)!.action, "resolved");
    assert.equal(listItems().length, 1);
  });
});
