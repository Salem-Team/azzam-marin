import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { describe, it } from "node:test";

const STOCK = "azzam-marine:warehouse-stock:v1";

/**
 * AM-09 on the stock ledger: before the fix a truncated or newer ledger read as
 * empty and the next movement replaced every balance and movement.
 */
describe("stock ledger quarantine (AM-09)", () => {
  it("keeps the unreadable ledger verbatim when the first movement is saved", async () => {
    const ledger =
      '{"version":2,"balances":[{"warehouseId":"wh-main","itemId":"item-001","qty":40}],"movements":[]}';
    globalThis.localStorage.setItem(STOCK, ledger);
    // Imported only now, so the store hydrates from the payload above.
    const { listQuarantinedPayloads } = await import("@/lib/browser-entity-store");
    const { receiveStock, getStockQty } = await import("@/lib/inventory-stock-store");

    receiveStock({ warehouseId: "wh-main", itemId: "item-002", qty: 1, reason: "test" });
    assert.equal(getStockQty("wh-main", "item-002"), 1);

    const q = listQuarantinedPayloads().filter((p) => p.key === STOCK);
    assert.equal(q.length, 1, "ledger copy kept");
    assert.equal(q[0]!.raw, ledger);
    assert.equal(q[0]!.reason, "unsupported-version");
  });
});
