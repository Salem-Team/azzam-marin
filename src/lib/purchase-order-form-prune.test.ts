/**
 * Regression: PO wizard Continue must ignore blank extra lines (DEF-06).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { pruneEmptyPoLines } from "@/components/purchasing/purchase-order-create-dialog";
import type { PurchaseOrderFormValues } from "@/types/purchase-order";

describe("PO form blank-line prune (DEF-06)", () => {
  it("keeps filled lines and drops empty add-line rows", () => {
    const lines: PurchaseOrderFormValues["lines"] = [
      { itemId: "item-001", quantity: "5", unitPrice: "40" },
      { itemId: "", quantity: "1", unitPrice: "0" },
      { itemId: "  ", quantity: "2", unitPrice: "10" },
    ];
    const pruned = pruneEmptyPoLines(lines);
    assert.equal(pruned.length, 1);
    assert.equal(pruned[0]?.itemId, "item-001");
  });

  it("returns empty when only blank lines exist", () => {
    const pruned = pruneEmptyPoLines([
      { itemId: "", quantity: "1", unitPrice: "0" },
    ]);
    assert.equal(pruned.length, 0);
  });
});
