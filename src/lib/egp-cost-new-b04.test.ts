/**
 * REM-A / NEW-B04 — an item whose catalog cost is recorded only in EGP
 * (costUsd 0, costEgp 2,900) must not count as a zero cost.
 *  Old: dashboard gross profit = full revenue (COGS 0); invoice profit = "no cost".
 *  New: the EGP cost is expressed in USD at the approved rate (48.5 seed), so
 *       COGS 2,900 EGP; without a rate the cost is unknown, never 0.
 * Cost basis (catalog vs landed vs average) stays CD-02 — not decided here.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { setup, inv, line } from "@/lib/test-support/finance-fixture";
import { grossProfitEgpForRange } from "@/lib/dashboard-metrics";
import { receiveStock } from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { createItem } from "@/lib/items-store";
import { resolveUnitCostEstimate } from "@/lib/profitability-math";
import { salesInvoiceProfitability } from "@/lib/sales-invoices-hub";
import { createSalesInvoice, getSalesInvoiceById, postSalesInvoice } from "@/lib/sales-invoices-store";

describe("NEW-B04 EGP-only catalog cost", () => {
  it("resolver converts at the given rate and is 'missing' without one", () => {
    const item = { costUsd: 0, costEgp: 2900, lastLandedCostUsd: null };
    const at = resolveUnitCostEstimate(item, 48.5);
    assert.equal(at.basis, "catalog_cost");
    assert.ok(Math.abs(at.unitCost - 2900 / 48.5) < 0.0001);
    assert.equal(resolveUnitCostEstimate(item).basis, "missing");
    assert.equal(resolveUnitCostEstimate(item, 0).basis, "missing");
    // A USD cost still wins over the EGP figure.
    assert.equal(resolveUnitCostEstimate({ costUsd: 50, costEgp: 2900 }, 48.5).unitCost, 50);
  });

  it("dashboard gross profit and invoice profit include the EGP cost", () => {
    const c = setup();
    const egpItem = createItem({
      ...EMPTY_ITEM_FORM, itemCode: "ITM-EGP", nameEn: "EGP cost", nameAr: "تكلفة جنيه",
      itemType: "spare_part", unitOfMeasure: "pcs", minStock: "1", costUsd: "0", costEgp: "2900", status: "active",
    } as never).id;
    receiveStock({ warehouseId: c.wh, itemId: egpItem, qty: 10, reason: "seed" });
    const draft = createSalesInvoice(inv(c, { invoiceDate: "2026-02-10", lines: [line(egpItem, 1, 100)] }));
    postSalesInvoice(draft.id);

    const gp = grossProfitEgpForRange({ from: "2026-02-01", to: "2026-02-28" });
    assert.ok(gp != null);
    // revenue 100 USD × 48.5 = 4,850 EGP; COGS 2,900 EGP → GP 1,950 (old code: 4,850).
    assert.ok(Math.abs(gp - 1950) < 0.05, `gross profit ${gp}`);

    const p = salesInvoiceProfitability(getSalesInvoiceById(draft.id)!);
    assert.equal(p.costIncomplete, false);
    assert.ok(p.cogsUsd != null && Math.abs(p.cogsUsd - 2900 / 48.5) < 0.01);
  });
});
