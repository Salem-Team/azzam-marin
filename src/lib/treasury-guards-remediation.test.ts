/**
 * REM-A6 — treasury guards.
 *  NEW-BLB-02: a funded cash box / bank account cannot be deactivated (its balance
 *  would vanish from liquidity); an empty one can.
 *  AM-34: a cash sale with no same-currency cash box is refused before any voucher
 *  exists — no orphan draft receipt, no stock issue.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createBankAccount, getBankAccountById, updateBankAccount } from "@/lib/bank-accounts-store";
import { getCashboxById, updateCashbox } from "@/lib/cashboxes-store";
import { getStockQty } from "@/lib/inventory-stock-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import { createSalesInvoice, getSalesInvoiceById, postSalesInvoice } from "@/lib/sales-invoices-store";
import { inv, line, setup, tryCode } from "@/lib/test-support/finance-fixture";

describe("funded treasury account deactivation (NEW-BLB-02)", () => {
  it("refuses deactivating a cash box that holds money, allows an empty one", () => {
    setup({ cashUsd: 5500 });
    const box = getCashboxById("cb-main")!;
    assert.equal(box.balance, 5500);
    assert.equal(tryCode(() => updateCashbox(box.id, { nameEn: box.nameEn, nameAr: box.nameAr, status: "inactive" })), "throw:has-balance");
    assert.equal(getCashboxById("cb-main")!.status, "active");
    const empty = getCashboxById("cb-egp")!;
    assert.equal(empty.balance, 0);
    assert.equal(updateCashbox(empty.id, { nameEn: empty.nameEn, nameAr: empty.nameAr, status: "inactive" }).status, "inactive");
  });

  it("refuses deactivating a funded bank account", () => {
    setup();
    const acct = createBankAccount({ code: "BNK-T", nameEn: "T", nameAr: "T", bankName: "B", accountNumber: "1", currency: "USD", status: "active", openingBalance: "250" } as never);
    assert.equal(getBankAccountById(acct.id)!.balance, 250);
    const values = { nameEn: "T", nameAr: "T", bankName: "B", accountNumber: "1", status: "inactive" as const };
    assert.equal(tryCode(() => updateBankAccount(acct.id, values)), "throw:has-balance");
    assert.equal(getBankAccountById(acct.id)!.status, "active");
  });
});

describe("cash sale with no same-currency cash box (AM-34)", () => {
  it("is refused with no orphan voucher and no stock movement", () => {
    const c = setup({ cashUsd: 1000 });
    const egp = getCashboxById("cb-egp")!;
    updateCashbox(egp.id, { nameEn: egp.nameEn, nameAr: egp.nameAr, status: "inactive" });
    const before = listReceiptsPayments().length;
    const si = createSalesInvoice(inv(c, { paymentMethod: "cash", currency: "EGP", lines: [line(c.itemA, 2, 500)] }));
    assert.equal(tryCode(() => postSalesInvoice(si.id)), "throw:settlement-funding-missing");
    assert.equal(listReceiptsPayments().length, before);
    assert.equal(getSalesInvoiceById(si.id)!.status, "draft");
    assert.equal(getStockQty(c.wh, c.itemA), 100);
  });
});
