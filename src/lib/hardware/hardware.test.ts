import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildDrawerKick, buildEscPosJob, code128Commands, rasterCommands, toMonoRaster, trimRaster } from "@/lib/hardware/escpos";
import { __resetScanBusForTests, dispatchScan, pushScanHandler } from "@/lib/hardware/scan-bus";
import { createWedgeDetector, splitSerialCodes } from "@/lib/hardware/scan-detector";
import { receiptOps } from "@/lib/hardware/receipt-raster";

function rgba(w: number, h: number, black: (x: number, y: number) => boolean): number[] {
  const out: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push(...(black(x, y) ? [0, 0, 0, 255] : [255, 255, 255, 255]));
  return out;
}

describe("ESC/POS (CR-HW-01)", () => {
  it("packs pixels MSB-first, 1 = black, and trims blank bottom rows", () => {
    const r = toMonoRaster(rgba(10, 4, (x, y) => y < 2 && (x === 0 || x === 9)), 10, 4);
    assert.equal(r.bytesPerRow, 2);
    assert.deepEqual([...r.data.slice(0, 2)], [0x80, 0x40]);
    const t = trimRaster(r);
    assert.equal(t.height, 2);
    assert.equal(t.data.length, 4);
  });

  it("treats transparent pixels as white", () => {
    const r = toMonoRaster([0, 0, 0, 0], 1, 1);
    assert.equal(r.data[0], 0);
  });

  it("emits GS v 0 bands with little-endian sizes", () => {
    const r = toMonoRaster(rgba(16, 300, () => true), 16, 300);
    const cmd = rasterCommands(r, 128);
    assert.deepEqual(cmd.slice(0, 8), [0x1d, 0x76, 0x30, 0, 2, 0, 128, 0]);
    // 3 bands: 128 + 128 + 44 rows
    assert.equal(cmd.length, 3 * 8 + 300 * 2);
    const third = 2 * (8 + 128 * 2);
    assert.deepEqual(cmd.slice(third, third + 8), [0x1d, 0x76, 0x30, 0, 2, 0, 44, 0]);
  });

  it("builds a full job: init, drawer, raster, barcode, feed, cut", () => {
    const r = toMonoRaster(rgba(8, 1, () => true), 8, 1);
    const job = [...buildEscPosJob({ raster: r, barcode: "SI-2026-0001", cut: true, drawer: true })];
    assert.deepEqual(job.slice(0, 2), [0x1b, 0x40]);
    assert.deepEqual(job.slice(5, 10), [0x1b, 0x70, 0, 25, 250]);
    assert.deepEqual(job.slice(-4), [0x1d, 0x56, 66, 3]);
    const k = job.findIndex((b, i) => b === 0x1d && job[i + 1] === 0x6b);
    assert.ok(k > 0);
    assert.equal(job[k + 2], 73);
    assert.equal(job[k + 3], 2 + "SI-2026-0001".length);
    const noCut = [...buildEscPosJob({ raster: r })];
    assert.notDeepEqual(noCut.slice(-4), [0x1d, 0x56, 66, 3]);
    assert.equal(noCut.indexOf(0x70), -1);
  });

  it("CODE128 drops non-ASCII and empty codes", () => {
    assert.deepEqual(code128Commands("رقم"), []);
    const c = code128Commands("A1");
    assert.ok(c.includes(0x7b));
    assert.deepEqual([...buildDrawerKick()], [0x1b, 0x40, 0x1b, 0x70, 0, 25, 250]);
  });

  it("receipt content keeps paid, remaining and foreign-currency rows", () => {
    const ops = receiptOps({
      locale: "ar", companyName: "عزام", companyAddress: "", companyPhone: "", taxId: "", title: "إيصال", number: "SI-1", date: "d",
      customer: "c", salesperson: null, payment: "آجل", currency: "EUR",
      booked: { label: "بالدولار", value: "USD 17.50" },
      lines: [{ description: "زيت", code: "ITM-1", qty: 1, unitPrice: "يورو 15.91", total: "يورو 15.91" }],
      gross: "g", discount: null, total: "يورو 15.91", paid: { paid: "يورو 5", remaining: "يورو 10.91" },
      printedBy: "p", printedAt: "t", footer: "",
      labels: { number: "n", date: "d", customer: "c", salesperson: "s", payment: "p", item: "i", qty: "q", total: "t", gross: "g", discount: "x", net: "الإجمالي", paid: "المدفوع", remaining: "الباقي", printedBy: "b" },
    });
    const rows = ops.filter((o) => o.t === "row").map((o) => (o as { right: string }).right);
    assert.ok(rows.includes("يورو 5") && rows.includes("يورو 10.91") && rows.includes("USD 17.50"));
  });
});

describe("barcode scanner input (CR-HW-01)", () => {
  it("accepts a fast burst ending in Enter", () => {
    const d = createWedgeDetector();
    let t = 1000;
    for (const ch of "6221001000001") assert.equal(d.key(ch, (t += 8)).kind, "none");
    assert.deepEqual(d.key("Enter", (t += 10)), { kind: "scan", code: "6221001000001" });
  });

  it("ignores human typing and short codes", () => {
    const d = createWedgeDetector();
    let t = 0;
    for (const ch of "ABCDEF") d.key(ch, (t += 180));
    assert.equal(d.key("Enter", (t += 150)).kind, "none");
    for (const ch of "AB") d.key(ch, (t += 5));
    assert.equal(d.key("Enter", (t += 5)).kind, "none");
  });

  it("keeps only the last burst when slow keys come first", () => {
    const d = createWedgeDetector();
    let t = 0;
    d.key("x", (t += 10));
    d.key("y", (t += 400));
    t += 400; // scanner burst starts later
    for (const ch of "ITM-0001") d.key(ch, (t += 6));
    assert.deepEqual(d.key("Enter", (t += 6)), { kind: "scan", code: "ITM-0001" });
  });

  it("splits serial scanner text on CR / LF", () => {
    let r = splitSerialCodes("", "ITM-00");
    assert.deepEqual(r, { codes: [], rest: "ITM-00" });
    r = splitSerialCodes(r.rest, "01\r\n622100\r");
    assert.deepEqual(r, { codes: ["ITM-0001", "622100"], rest: "" });
  });

  it("routes scans to the newest handler, falling through on false", () => {
    __resetScanBusForTests();
    const got: string[] = [];
    pushScanHandler((c) => void got.push(`base:${c}`));
    const off = pushScanHandler((c) => (c.startsWith("X") ? false : void got.push(`form:${c}`)));
    assert.equal(dispatchScan("A1"), true);
    assert.equal(dispatchScan("X9"), true);
    off();
    dispatchScan("B2");
    assert.deepEqual(got, ["form:A1", "base:X9", "base:B2"]);
    __resetScanBusForTests();
    assert.equal(dispatchScan("C3"), false);
  });
});
