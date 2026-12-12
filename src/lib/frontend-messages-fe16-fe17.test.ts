/**
 * REM-F / FE-16 + FE-17 — message correctness.
 *  FE-16: a negative FX rate ("-5") must report the range rule, not "not a number".
 *  FE-17: a bulk price-history summary must not leak the raw "percent" token into
 *         Arabic, and must format numbers (17.5 → 17.5%, 18.375 → 18.38).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { bulkPriceChangeSummary } from "@/lib/bulk-price-updates-store";
import { validateRateForm } from "@/lib/exchange-rates-overview";

const base = { effectiveDate: "2026-12-12", notes: "" };

describe("FE-16 FX rate validation messages", () => {
  it("negative rates are out of range, malformed text stays invalid", () => {
    assert.equal(validateRateForm({ ...base, egpPerUsd: "-5" }, []).egpPerUsd, "range");
    assert.equal(validateRateForm({ ...base, egpPerUsd: "-0.5" }, []).egpPerUsd, "range");
    assert.equal(validateRateForm({ ...base, egpPerUsd: "0" }, []).egpPerUsd, "range");
    assert.equal(validateRateForm({ ...base, egpPerUsd: "abc" }, []).egpPerUsd, "invalid");
    assert.equal(validateRateForm({ ...base, egpPerUsd: "1.23456" }, []).egpPerUsd, "invalid");
    assert.equal(validateRateForm({ ...base, egpPerUsd: "48.5" }, []).egpPerUsd, undefined);
  });
});

describe("FE-17 bulk price-history summary", () => {
  it("Arabic has no English mode token and formats the numbers", () => {
    const ar = bulkPriceChangeSummary("ar", "percent", 17.5, "ITM-0001", 17.5, 18.375);
    assert.doesNotMatch(ar, /percent|absolute/i);
    assert.match(ar, /نسبة \+17\.5%/);
    assert.match(ar, /18\.38/);
    assert.doesNotMatch(ar, /18\.375/);
  });
  it("English reads naturally for both modes", () => {
    assert.equal(
      bulkPriceChangeSummary("en", "percent", 5, "ITM-0001", 17.5, 18.38),
      "Bulk update (percentage +5%): ITM-0001 17.5 → 18.38",
    );
    assert.equal(
      bulkPriceChangeSummary("en", "absolute", -2, "ITM-0002", 10, 8),
      "Bulk update (fixed amount −2): ITM-0002 10 → 8",
    );
  });
});
