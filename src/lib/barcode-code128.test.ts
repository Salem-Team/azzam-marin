import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { barcodePayload, buildCode128Svg } from "@/lib/barcode-code128";

describe("barcode-code128", () => {
  it("keeps invoice-style payloads", () => {
    assert.equal(barcodePayload("PI-2026-0001"), "PI-2026-0001");
    assert.equal(barcodePayload("  SI-2026-0002  "), "SI-2026-0002");
  });

  it("renders SVG with bars and readable text", () => {
    const svg = buildCode128Svg("PI-2026-0001");
    assert.match(svg, /^<svg /);
    assert.match(svg, /<rect /);
    assert.match(svg, />PI-2026-0001</);
  });

  it("falls back when empty", () => {
    assert.equal(barcodePayload(""), "AZZAM");
    assert.match(buildCode128Svg("   "), /AZZAM/);
  });
});
