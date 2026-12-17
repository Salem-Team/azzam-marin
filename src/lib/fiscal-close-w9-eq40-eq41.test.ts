/**
 * W9 (fiscal close) — ERP_QUALITY_2026 EQ-39 / EQ-40 / EQ-41.
 *  EQ-40: a back-dated close froze today's cash and bank. In the browser run,
 *         FY2025 (closed at 2025-12-31) froze cash USD 50 that was received on
 *         2026-02-16, and the FY2026 opening said USD 50 while the FY2026 cash
 *         position on the same page said opening 0 + 50 collected.
 *  EQ-41: pre-close checks covered draft sales / purchase invoices and vouchers
 *         only; TA2-FYC-03 step 1 also names unposted documents and incomplete
 *         allocations (draft expenses, draft returns, unapproved landed cost).
 *  EQ-39: the "Fiscal years" KPI footer read "1 · 0 open · closed".
 */
import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { createExpense, __resetExpensesStoreForTests } from "@/lib/expenses-store";
import {
  __resetFiscalCloseStoreForTests,
  executeFiscalClose,
  getOpeningBalanceForYear,
  treasuryBalancesAsOf,
} from "@/lib/fiscal-close-store";
import { buildFiscalYearSummary, buildPreCloseChecks } from "@/lib/fiscal-year-hub";
import { __resetFiscalYearsStoreForTests, createFiscalYear, getFiscalYearById } from "@/lib/fiscal-years-store";
import { upsertImportCost } from "@/lib/import-costs-store";
import { createImportShipment, postImportShipmentReceipt } from "@/lib/import-shipments-store";
import { createReceiptPayment, postReceiptPayment } from "@/lib/receipts-payments-store";
import { rcpt, setup } from "@/lib/test-support/finance-fixture";

function years() {
  __resetFiscalYearsStoreForTests([]);
  __resetFiscalCloseStoreForTests();
  const fy25 = createFiscalYear({ code: "FY2025", nameEn: "2025", nameAr: "2025", startDate: "2025-01-01", endDate: "2025-12-31" });
  const fy26 = createFiscalYear({ code: "FY2026", nameEn: "2026", nameAr: "2026", startDate: "2026-01-01", endDate: "2026-12-31" });
  return { fy25, fy26 };
}

describe("EQ-40: back-dated close takes cash and bank as of the closing date", () => {
  it("cash received in 2026 is not frozen into the FY2025 close or the FY2026 opening", () => {
    const c = setup();
    const { fy25, fy26 } = years();
    postReceiptPayment(createReceiptPayment(rcpt(c, 50, { documentDate: "2026-02-16" })).id);

    assert.deepEqual(treasuryBalancesAsOf("2025-12-31").cash, { usd: 0, egp: 0 });
    assert.equal(treasuryBalancesAsOf("2026-02-16").cash.usd, 50, "counted from its own day");

    const { close } = executeFiscalClose(fy25.id, "2025-12-31");
    assert.equal(close.snapshot.cash.usd, 0);
    assert.equal(close.snapshot.bank.usd, 0);
    assert.equal(close.snapshot.reconciliationStatus, "partial", "AR / AP are still capture-time");

    const opening = getOpeningBalanceForYear(fy26.id)!;
    assert.equal(opening.balances.cash.usd, 0);
    // The FY2026 cash position on the page must agree with the carried opening.
    const pos = buildFiscalYearSummary(getFiscalYearById(fy26.id)!).cash.USD;
    assert.equal(pos.opening, opening.balances.cash.usd);
  });

  it("money dated on or before the closing day stays in the snapshot", () => {
    const c = setup();
    const { fy25 } = years();
    postReceiptPayment(createReceiptPayment(rcpt(c, 30, { documentDate: "2025-12-31" })).id);
    postReceiptPayment(createReceiptPayment(rcpt(c, 20, { documentDate: "2026-01-01" })).id);
    const { close } = executeFiscalClose(fy25.id, "2025-12-31");
    assert.equal(close.snapshot.cash.usd, 30);
  });
});

describe("EQ-41: pre-close checks flag unposted documents and pending allocations", () => {
  it("a draft expense dated in the year is a warning", () => {
    setup();
    __resetExpensesStoreForTests();
    const { fy25 } = years();
    createExpense({
      expenseTypeId: "ext-rent", amount: "100", currency: "USD", funding: "cashbox", cashboxId: "cb-main",
      bankAccountId: "", payee: "Landlord", documentDate: "2025-05-01", notes: "",
    } as never);
    const fy = getFiscalYearById(fy25.id)!;
    const check = buildPreCloseChecks(fy, buildFiscalYearSummary(fy)).find((x) => x.id === "drafts-expenses")!;
    assert.equal(check.severity, "warning");
    assert.equal(check.count, 1);
  });

  it("an unapproved worksheet for a shipment received this year is a warning, never a blocker", () => {
    const c = setup();
    const { fy26 } = years();
    const shipment = createImportShipment({
      supplierId: c.sup, purchaseOrderId: "", status: "arrived", shipDate: "2026-02-01", expectedArrivalDate: "2026-02-20",
      actualArrivalDate: "", containerNumber: "C1", sealNumber: "", vesselName: "", billOfLading: "", documentNotes: "",
      lines: [{ itemId: c.itemA, quantity: "2", unitCost: "5", weightKg: "1" }],
    } as never);
    postImportShipmentReceipt(shipment.id, c.wh);
    upsertImportCost({
      shipmentId: shipment.id, allocationMethod: "value",
      charges: [{ kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "10" }],
    } as never);
    const fy = getFiscalYearById(fy26.id)!;
    const checks = buildPreCloseChecks(fy, buildFiscalYearSummary(fy));
    const check = checks.find((x) => x.id === "allocations-pending")!;
    assert.equal(check.severity, "warning");
    assert.equal(check.count, 1);
    assert.ok(!checks.some((x) => x.severity === "blocker"), "DEC-TA2-FY-CLOSE is open: warn only");
  });

  it("every check id has EN and AR text for its ok and warning states", () => {
    const i18n = readFileSync(join(process.cwd(), "src/i18n/fiscal-years-hub.ts"), "utf8");
    for (const id of ["drafts-expenses", "drafts-returns", "allocations-pending"]) {
      for (const state of ["ok", "warning"]) {
        const n = i18n.split("\n").filter((l) => l.includes(`"fy.check.${id}.${state}"`)).length;
        assert.equal(n, 2, `fy.check.${id}.${state} in EN and AR`);
      }
    }
  });
});

describe("EQ-39: fiscal years KPI footer keeps each count next to its word", () => {
  it("uses the open / closed status words, not one trailing 'open · closed'", () => {
    const src = readFileSync(join(process.cwd(), "src/components/annex02/fiscal-years-workspace.tsx"), "utf8");
    assert.doesNotMatch(src, /fy\.kpi\.openClosed/);
    assert.match(src, /formatCount\(openCount, locale\)\} \$\{tfy\(locale, "fy\.status\.open"\)\}/);
    assert.match(src, /formatCount\(closedCount, locale\)\} \$\{tfy\(locale, "fy\.status\.closed"\)\}/);
  });
});
