import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ITEM_DOC_MAX_BYTES,
  validateItemDocumentFile,
} from "@/lib/item-documents-store";

describe("validateItemDocumentFile", () => {
  it("accepts a pdf under the size limit", () => {
    const file = new File(["%PDF-1.4 demo"], "catalogue.pdf", {
      type: "application/pdf",
    });
    assert.equal(validateItemDocumentFile(file).ok, true);
  });

  it("accepts png jpeg webp", () => {
    for (const [name, type] of [
      ["cert.png", "image/png"],
      ["scan.jpg", "image/jpeg"],
      ["scan.webp", "image/webp"],
    ] as const) {
      const file = new File(["x"], name, { type });
      assert.equal(validateItemDocumentFile(file).ok, true);
    }
  });

  it("rejects empty files", () => {
    const file = new File([], "empty.pdf", { type: "application/pdf" });
    const result = validateItemDocumentFile(file);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, "empty");
  });

  it("rejects oversized files", () => {
    const big = new Uint8Array(ITEM_DOC_MAX_BYTES + 1);
    const file = new File([big], "big.pdf", { type: "application/pdf" });
    const result = validateItemDocumentFile(file);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, "too-large");
  });

  it("rejects unsupported types", () => {
    const file = new File(["x"], "notes.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const result = validateItemDocumentFile(file);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, "invalid-type");
  });
});