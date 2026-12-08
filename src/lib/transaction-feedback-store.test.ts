import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";

import {
  clearTransactionFeedbackHistory,
  dismissTransactionFeedback,
  getActiveTransactionFeedback,
  listTransactionFeedbackHistory,
  pushTransactionFeedback,
} from "@/lib/transaction-feedback-store";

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

describe("transaction-feedback-store", () => {
  beforeEach(() => {
    ensureLocalStorage();
    dismissTransactionFeedback();
    clearTransactionFeedbackHistory();
  });

  it("keeps sticky success active until dismissed", () => {
    const item = pushTransactionFeedback({
      tone: "success",
      titleEn: "Posted",
      titleAr: "تم الترحيل",
      reference: "SI-1",
      sticky: true,
    });
    assert.equal(getActiveTransactionFeedback()?.id, item.id);
    dismissTransactionFeedback(item.id);
    assert.equal(getActiveTransactionFeedback(), null);
  });

  it("records history and replaces active on newer push", () => {
    pushTransactionFeedback({
      tone: "success",
      titleEn: "A",
      titleAr: "أ",
      reference: "A-1",
    });
    const b = pushTransactionFeedback({
      tone: "error",
      titleEn: "B",
      titleAr: "ب",
      reference: "B-1",
    });
    assert.equal(getActiveTransactionFeedback()?.id, b.id);
    assert.ok(listTransactionFeedbackHistory().length >= 2);
  });
});
