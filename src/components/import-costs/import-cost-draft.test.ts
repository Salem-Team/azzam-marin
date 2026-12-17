import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  blankCharge,
  chargeFxMissing,
  chargeUsd,
  draftFromRecord,
  draftSignature,
  draftToValues,
  emptyDraft,
} from "@/components/import-costs/import-cost-draft";
import type { ImportCostRecord } from "@/types/import-cost";

const RECORD: ImportCostRecord = {
  id: "ic-0001",
  shipmentId: "ish-1",
  charges: [
    // Saved from the Arabic UI before the fix: AR default label in both languages.
    { id: "icc-1", kind: "freight", descriptionEn: "الشحن الدولي", descriptionAr: "الشحن الدولي", amount: 1800, allocationMethod: null },
    { id: "icc-2", kind: "customs", descriptionEn: "Broker invoice", descriptionAr: "Broker invoice", amount: 824.74, currency: "EGP", originalAmount: 40000, fxRate: 48.5, allocationMethod: "quantity" },
  ],
  allocationMethod: "value",
  manualShares: [],
  notes: "n",
  allocatedAt: null,
  allocationTotalCharges: 0,
  allocationTotalAllocated: 0,
  catalogCostAppliedAt: null,
  createdAt: "2026-12-12T00:00:00.000Z",
  updatedAt: "2026-12-12T00:00:00.000Z",
};

describe("import-cost worksheet draft (add/edit popup)", () => {
  it("converts EGP charges at their own rate and flags a missing rate", () => {
    const c = { ...blankCharge("customs"), currency: "EGP" as const, amount: "40000", fxRate: "48.5" };
    assert.equal(chargeUsd(c), 824.74);
    assert.equal(chargeFxMissing(c), false);
    assert.equal(chargeFxMissing({ ...c, fxRate: "" }), true);
    assert.equal(chargeUsd({ ...c, fxRate: "" }), 0);
  });

  it("prefills from a record: original EGP amount, rate, and default labels left blank", () => {
    const d = draftFromRecord(RECORD, "en");
    assert.equal(d.charges[0]!.description, "");
    assert.equal(d.charges[1]!.description, "Broker invoice");
    assert.equal(d.charges[1]!.amount, "40000");
    assert.equal(d.charges[1]!.fxRate, "48.5");
    assert.equal(d.charges[1]!.method, "quantity");
  });

  it("saves default labels bilingually and drops blank rows", () => {
    const d = draftFromRecord(RECORD, "ar");
    d.charges.push(blankCharge("insurance"));
    const v = draftToValues(d, "ish-1", undefined);
    assert.equal(v.charges.length, 2);
    assert.equal(v.charges[0]!.descriptionEn, "International freight");
    assert.equal(v.charges[0]!.descriptionAr, "الشحن الدولي");
    assert.equal(v.charges[1]!.descriptionEn, "Broker invoice");
    assert.equal(v.manualShares, undefined);
  });

  it("detects changes through the signature", () => {
    const a = emptyDraft();
    const b = { ...a, charges: a.charges.map((c) => ({ ...c, amount: "10" })) };
    assert.notEqual(draftSignature(a), draftSignature(b));
    assert.equal(draftSignature(a), draftSignature({ ...a, notes: "  " }));
  });
});
