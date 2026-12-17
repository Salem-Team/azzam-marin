import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { auditFieldLabel } from "@/lib/audit/audit-field-labels";

describe("audit record page: readable field labels", () => {
  it("labels known keys in EN and AR", () => {
    assert.equal(auditFieldLabel("nameEn", "en"), "Name (English)");
    assert.equal(auditFieldLabel("nameEn", "ar"), "الاسم بالإنجليزية");
    assert.equal(auditFieldLabel("sellEgp", "ar"), "سعر البيع بالجنيه");
    assert.equal(auditFieldLabel("status", "en"), "Status");
  });
  it("labels each part of a dotted key", () => {
    assert.equal(auditFieldLabel("lines.status", "en"), "Lines · Status");
  });
  it("never hides an unknown key", () => {
    assert.equal(auditFieldLabel("deliveryWindowDays", "en"), "Delivery window days");
    assert.equal(auditFieldLabel("deliveryWindowDays", "ar"), "deliveryWindowDays");
  });
  it("the record page uses the labels instead of the raw key", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/components/audit/audit-record-view.tsx", "utf8");
    assert.match(src, /auditFieldLabel\(d\.field, locale\)/);
    assert.doesNotMatch(src, />\s*\{d\.field\}\s*</);
  });
});
