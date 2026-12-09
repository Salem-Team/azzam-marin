import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  hasNonLatinDigits,
  normalizeNumericInput,
  toLatinDigits,
} from "@/lib/latin-digits";

describe("latin-digits", () => {
  it("maps Arabic-Indic digits to Latin", () => {
    assert.equal(toLatinDigits("١٢٣٤٥٦٧٨٩٠"), "1234567890");
  });

  it("maps Persian digits to Latin", () => {
    assert.equal(toLatinDigits("۱۲۳۴۵۶۷۸۹۰"), "1234567890");
  });

  it("maps Arabic decimal and group separators", () => {
    assert.equal(toLatinDigits("١٬٢٣٤٫٥٦"), "1,234.56");
  });

  it("leaves Latin digits unchanged", () => {
    assert.equal(toLatinDigits("1,234.56"), "1,234.56");
    assert.equal(hasNonLatinDigits("1,234.56"), false);
  });

  it("normalizeNumericInput strips grouping for parse", () => {
    assert.equal(normalizeNumericInput("١٬٢٣٤٫٥"), "1234.5");
    assert.equal(normalizeNumericInput("1,234.5"), "1234.5");
  });
});
