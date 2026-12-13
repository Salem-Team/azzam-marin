/**
 * REM-A / AM-41, D3, D4 — treasury movements.
 *  D3: a voucher dated 2026-02-16 but posted on 2026-12-12 belongs to February
 *      in the cash statement and cash-flow report (was filed under December).
 *  D4: history is not cut at 500 movements; the full-history opening stays exact.
 *  Fallback day for undated (legacy) movements is the local day, not the UTC day.
 */
process.env.TZ = "Africa/Cairo";
import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";

import { setup, rcpt } from "@/lib/test-support/finance-fixture";
import { __applyCashboxMovement, getCashboxById } from "@/lib/cashboxes-store";
import { buildCashFlowStatement } from "@/lib/cash-flow-statement";
import { buildAccountStatement, getTreasuryAccount } from "@/lib/finance-hub";
import { createReceiptPayment, postReceiptPayment } from "@/lib/receipts-payments-store";
import { movementDay } from "@/lib/treasury-movement-date";
import type { DateRangeValue } from "@/lib/date-range";

const range = (from: string, to: string): DateRangeValue => ({
  start: new Date(`${from}T00:00:00`),
  end: new Date(`${to}T23:59:59`),
  preset: "custom" as DateRangeValue["preset"],
});
const FEB = range("2026-02-01", "2026-02-28");
const DEC = range("2026-12-01", "2026-12-31");

describe("AM-41 / D3 treasury movements follow the document date", () => {
  it("a February voucher posted in December is a February statement line", () => {
    mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-12T10:00:00.000Z").getTime() });
    try {
      const c = setup();
      const v = createReceiptPayment(rcpt(c, 50, { documentDate: "2026-02-16" }));
      postReceiptPayment(v.id);
      const m = getCashboxById("cb-main")!.movements.find((x) => x.referenceId === v.id)!;
      assert.equal(m.documentDate, "2026-02-16");
      assert.equal(m.at.slice(0, 10), "2026-12-12", "posting time is kept for audit");

      const acct = getTreasuryAccount("cashbox", "cb-main")!;
      const feb = buildAccountStatement(acct, FEB);
      const dec = buildAccountStatement(acct, DEC);
      assert.deepEqual(feb.lines.map((l) => l.referenceId), [v.id]);
      assert.equal(feb.lines[0]!.date, "2026-02-16");
      assert.equal(dec.lines.length, 0);
      assert.equal(feb.closing - feb.opening, 50);

      const cfFeb = buildCashFlowStatement(FEB);
      const cfDec = buildCashFlowStatement(DEC);
      assert.ok(cfFeb.lines.some((l) => l.referenceId === v.id));
      assert.ok(!cfDec.lines.some((l) => l.referenceId === v.id));
    } finally {
      mock.timers.reset();
    }
  });
});

describe("AM-41 / D4 no 500-movement cap", () => {
  it("keeps every movement and the opening stays exact", () => {
    setup();
    for (let i = 0; i < 520; i += 1) __applyCashboxMovement("cb-main", 1, `r-${i}`, "in", "in");
    const box = getCashboxById("cb-main")!;
    assert.equal(box.movements.filter((m) => m.referenceId.startsWith("r-")).length, 520);
    const st = buildAccountStatement(getTreasuryAccount("cashbox", "cb-main")!);
    assert.equal(st.closing - st.opening, st.lines.reduce((s, l) => s + l.amount, 0));
    assert.equal(st.opening, box.balance - box.movements.reduce((s, m) => s + m.amount, 0));
    assert.equal(st.derivedOpening, false);
  });
});

describe("AM-41 undated movement day", () => {
  it("uses the local day of the posting time, not the UTC day", () => {
    // 2026-03-01 23:30 UTC is 2026-03-02 01:30 in Cairo.
    assert.equal(movementDay({ at: "2026-03-01T23:30:00.000Z" }), "2026-03-02");
    assert.equal(movementDay({ at: "2026-03-01T23:30:00.000Z", documentDate: "2026-02-27" }), "2026-02-27");
    assert.equal(movementDay({ at: "2026-03-01T23:30:00.000Z", documentDate: "bad" }), "2026-03-02");
  });
});
