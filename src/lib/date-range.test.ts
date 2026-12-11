import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isoDateString, resolveDatePreset } from "@/lib/date-range";

/** Inclusive day count between two `YYYY-MM-DD` strings. */
function daySpan(from: string, to: string): number {
  return (
    Math.round(
      (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
        86_400_000,
    ) + 1
  );
}

describe("date-range calendar days", () => {
  it("keeps local midnight on its own calendar day", () => {
    // toISOString() would report 2026-12-10 for this in UTC+ time zones.
    assert.equal(isoDateString(new Date(2026, 11, 11, 0, 0, 0)), "2026-12-11");
    assert.equal(isoDateString(new Date(2026, 11, 11, 23, 59, 59)), "2026-12-11");
  });

  it("last30 spans exactly 30 calendar days ending today", () => {
    const ref = new Date(2026, 11, 11, 15, 0, 0);
    const range = resolveDatePreset("last30", ref);
    const from = isoDateString(range.start);
    const to = isoDateString(range.end);
    assert.equal(to, "2026-12-11");
    assert.equal(from, "2026-11-12");
    assert.equal(daySpan(from, to), 30);
  });
});
