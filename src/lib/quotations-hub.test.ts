import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildQuotationRow, buildQuotationsHub, filterQuotationRows, quotationShareText, whatsappDigits } from "@/lib/quotations-hub";
import type { QuotationRecord, QuotationStatus } from "@/types/quotation";

if (typeof globalThis.localStorage === "undefined") {
  const mem = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: (i: number) => [...mem.keys()][i] ?? null,
    get length() {
      return mem.size;
    },
  } as Storage;
}

const STAMP = "2026-01-01T00:00:00.000Z";

function q(id: string, status: QuotationStatus, quoteDate: string, validUntil: string, lines: Array<[string, number, number, number]>, extra: Partial<QuotationRecord> = {}): QuotationRecord {
  return {
    id,
    number: id,
    customerId: "c-1",
    quoteDate,
    validUntil,
    currency: "USD",
    status,
    notes: "",
    lines: lines.map(([itemId, quantity, unitPrice, discount]) => ({ itemId, itemCode: itemId, descriptionEn: itemId, descriptionAr: itemId, quantity, unitPrice, discount })),
    createdAt: STAMP,
    updatedAt: STAMP,
    ...extra,
  };
}

describe("quotations-hub (TA-09-01)", () => {
  const asOf = "2026-03-10";
  const all = [
    q("QT-1", "draft", "2026-03-01", "2026-03-14", [["A", 2, 100, 20]]), // 180, expiring in 4 days
    q("QT-2", "sent", "2026-03-02", "2026-04-30", [["B", 1, 300, 0]]), // 300
    q("QT-3", "accepted", "2026-03-03", "2026-03-20", [["A", 1, 500, 0]], { convertToInvoiceId: "SI-X" }),
    q("QT-4", "accepted", "2026-03-04", "2026-03-20", [["B", 2, 50, 0]]),
    q("QT-5", "rejected", "2026-03-05", "2026-03-20", [["A", 1, 10, 0]]),
    q("QT-6", "expired", "2026-02-01", "2026-02-15", [["A", 1, 10, 0]]),
    q("QT-OUT", "draft", "2025-12-01", "2026-03-11", [["A", 1, 999, 0]]),
  ];

  it("computes gross / discount / validity per row", () => {
    const row = buildQuotationRow(all[0]!, asOf);
    assert.equal(row.gross, 200);
    assert.equal(row.total, 180);
    assert.equal(row.discountPct, 10);
    assert.equal(row.daysLeft, 4);
    assert.equal(row.expiringSoon, true);
    assert.equal(buildQuotationRow(all[2]!, asOf).expiringSoon, false, "accepted is not open");
  });

  it("builds pipeline, win rate and conversion KPIs for the period", () => {
    const hub = buildQuotationsHub(all, { from: "2026-01-01", to: "2026-12-31" }, asOf);
    assert.equal(hub.totals.documents, 6);
    assert.equal(hub.totals.pipelineUsd, 480);
    assert.equal(hub.totals.acceptedUsd, 600);
    // 2 accepted ÷ (2 accepted + 1 rejected + 1 expired)
    assert.equal(hub.totals.winRatePct, 50);
    assert.equal(hub.totals.converted, 1);
    assert.equal(hub.totals.awaitingConversion, 1);
    assert.equal(hub.totals.expiringSoon, 1);
    // Expiring list is period-independent: QT-OUT (1 day) before QT-1 (4 days).
    assert.deepEqual(hub.expiring.map((r) => r.record.id), ["QT-OUT", "QT-1"]);
    assert.equal(hub.topItems[0]?.itemId, "A");
  });

  it("filters the register and formats share text", () => {
    const hub = buildQuotationsHub(all, { from: "2026-01-01", to: "2026-12-31" }, asOf);
    assert.equal(filterQuotationRows(hub.rows, { query: "", status: "accepted", currency: "" }).length, 2);
    assert.equal(filterQuotationRows(hub.rows, { query: "qt-2", status: "all", currency: "" }).length, 1);
    assert.equal(filterQuotationRows(hub.rows, { query: "", status: "all", currency: "EGP" }).length, 0);
    const text = quotationShareText(hub.rows.find((r) => r.record.id === "QT-1")!, "en", (v) => `USD ${v}`, (d) => d);
    assert.match(text, /Quotation QT-1/);
    assert.match(text, /Total: USD 180/);
    assert.equal(whatsappDigits("+20 100-123-4567"), "201001234567");
    assert.equal(whatsappDigits("0020 100 123 4567"), "201001234567");
    assert.equal(whatsappDigits("123"), null);
  });
});
