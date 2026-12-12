import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { applyScanToLines, buildBarcodeLabelsHtml, findItemByScan } from "@/lib/pos-print";

const items = [
  { id: "a", itemCode: "ITM-1", barcode: "6221234567890", partNumber: "P-9", status: "active" },
  { id: "b", itemCode: "ITM-2", barcode: null, partNumber: null, status: "active" },
  { id: "c", itemCode: "ITM-3", barcode: "999", partNumber: null, status: "inactive" },
];
const blank = { itemId: "", quantity: "1", unitPrice: "", discount: "0" };

describe("POS scan entry (TA3-POS-01)", () => {
  it("matches barcode, then item code, then part number; skips inactive", () => {
    assert.equal(findItemByScan(" 6221234567890 ", items)?.id, "a");
    assert.equal(findItemByScan("itm-2", items)?.id, "b");
    assert.equal(findItemByScan("p-9", items)?.id, "a");
    assert.equal(findItemByScan("999", items), undefined);
    assert.equal(findItemByScan("", items), undefined);
  });

  it("fills the empty line, appends new items, and increments on repeat scan", () => {
    let r = applyScanToLines([blank], "a", "10", blank);
    assert.equal(r.lines.length, 1);
    assert.deepEqual(r.lines[0], { itemId: "a", quantity: "1", unitPrice: "10", discount: "0" });
    r = applyScanToLines(r.lines, "b", "5", blank);
    assert.equal(r.lines.length, 2);
    r = applyScanToLines(r.lines, "a", "10", blank);
    assert.equal(r.incremented, true);
    assert.equal(r.lines[0]!.quantity, "2");
    assert.equal(r.lines.length, 2);
  });

  it("builds the requested number of labels", () => {
    const html = buildBarcodeLabelsHtml({ code: "ITM-1", name: "<Filter>", price: "$10" }, 3, "50x25", "en");
    assert.equal(html.match(/class="l"/g)?.length, 3);
    assert.ok(html.includes("&lt;Filter&gt;"));
  });
});
