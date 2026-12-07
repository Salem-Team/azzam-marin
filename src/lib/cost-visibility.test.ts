import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetCostVisibilityPrefsForTests,
  canViewCostClass,
  COST_VISIBILITY_HONESTY_EN,
  resolveCostVisibilityMatrix,
  setRoleCostVisibility,
} from "@/lib/cost-visibility";
import { __resetDemoPersonaForTests, setDemoPersona } from "@/lib/settings/demo-persona-store";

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

describe("cost-visibility", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCostVisibilityPrefsForTests();
    __resetDemoPersonaForTests();
  });

  it("states FE masking honesty", () => {
    assert.match(COST_VISIBILITY_HONESTY_EN, /CR-AUTH-01/);
  });

  it("denies item cost for sales persona by default", () => {
    setDemoPersona("sales");
    assert.equal(canViewCostClass("item_cost"), false);
    assert.equal(canViewCostClass("supplier_commercial"), false);
  });

  it("allows overrides per role", () => {
    setDemoPersona("sales");
    setRoleCostVisibility("sales", { item_cost: true });
    assert.equal(canViewCostClass("item_cost"), true);
    const matrix = resolveCostVisibilityMatrix("sales");
    assert.equal(matrix.item_cost, true);
  });
});