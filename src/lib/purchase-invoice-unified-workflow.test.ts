import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ACTIVE_NAV_ITEMS,
  ALL_NAV_ITEMS,
  findNavItemByHref,
  findNavItemById,
  NAVIGATION_GROUPS,
} from "@/config/navigation";
import { MOBILE_BOTTOM_TABS } from "@/config/mobile-navigation";

describe("CR-PURCHASE-INVOICE-02 unified purchasing nav", () => {
  it("retires purchase-orders from active sidebar leaves", () => {
    const po = findNavItemById("purchase-orders");
    assert.ok(po);
    assert.equal(po.retired, true);
    assert.ok(!ACTIVE_NAV_ITEMS.some((item) => item.id === "purchase-orders"));
    assert.ok(ALL_NAV_ITEMS.some((item) => item.id === "purchase-orders"));

    const purchasing = NAVIGATION_GROUPS.find(
      (g) => g.id === "purchasing-import",
    );
    assert.ok(purchasing);
    const visible = purchasing.items.filter((item) => !item.retired);
    assert.ok(visible.some((item) => item.id === "purchase-invoices"));
    assert.ok(!visible.some((item) => item.id === "purchase-orders"));
  });

  it("keeps legacy PO routes resolvable for breadcrumbs and archive", () => {
    const list = findNavItemByHref("/purchase-orders");
    const detail = findNavItemByHref("/purchase-orders/PO-LEGACY-1");
    assert.equal(list?.id, "purchase-orders");
    assert.equal(detail?.id, "purchase-orders");
  });

  it("points mobile purchasing tab at purchase invoices", () => {
    const tab = MOBILE_BOTTOM_TABS.find((t) => t.id === "purchasing");
    assert.ok(tab && tab.kind === "route");
    assert.equal(tab.href, "/purchase-invoices");
    assert.ok(tab.matchIds.includes("purchase-invoices"));
  });

  it("keeps purchase invoices as the primary purchasing leaf", () => {
    const pi = findNavItemById("purchase-invoices");
    assert.ok(pi);
    assert.notEqual(pi.retired, true);
    assert.equal(pi.href, "/purchase-invoices");
  });
});
