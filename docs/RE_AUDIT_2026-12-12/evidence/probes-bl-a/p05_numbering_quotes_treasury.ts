// AM-38 numbering, AM-39 quotations, AM-41 treasury history/dates, AM-61 supplier bank/IBAN, cash/bank balance calc.
import { setup, check, summary, inv, line, rcpt, pay, tryCode, directPi } from "./h";
import { createQuotation, deleteQuotation, markQuotationSent, markQuotationAccepted, convertAcceptedQuotationToInvoice, listQuotations } from "@/lib/quotations-store";
import { createSalesInvoice, postSalesInvoice, cancelSalesInvoice } from "@/lib/sales-invoices-store";
import { createReceiptPayment, postReceiptPayment, voidReceiptPayment } from "@/lib/receipts-payments-store";
import { getCashboxById, __applyCashboxMovement } from "@/lib/cashboxes-store";
import { createBankAccount, getBankAccountById } from "@/lib/bank-accounts-store";
import { createDirectPurchaseInvoice, postPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { addSupplier } from "@/lib/suppliers-store";
import { EMPTY_SUPPLIER_FORM, validateSupplierForm } from "@/lib/suppliers/supplier-validation";

const q = (c: any, lines: any[]) => ({ customerId: c.cust, quoteDate: "2026-02-01", validUntil: "2026-12-31", currency: "USD", notes: "", lines } as any);

// ---------- AM-38 numbering ----------
{
  const c = setup();
  const a = createQuotation(q(c, [line(c.itemA, 1, 10)]));
  const b = createQuotation(q(c, [line(c.itemA, 1, 10)]));
  deleteQuotation(a.id);
  const d = createQuotation(q(c, [line(c.itemA, 1, 10)]));
  const nums = listQuotations().map((x) => x.number);
  check("AM-38", "no duplicate quotation numbers after delete", nums.length, new Set(nums).size);
  check("AM-38", "deleted id not reused", true, d.id !== a.id);
  console.log("INFO quotation numbers:", nums.join(","), "ids:", listQuotations().map((x) => x.id).join(","), "deleted id:", a.id);
}

// ---------- AM-39 quotations ----------
{
  const c = setup();
  const dup = tryCode(() => createQuotation(q(c, [line(c.itemA, 1, 10), line(c.itemA, 2, 10)])));
  check("AM-39", "quotation with duplicate item lines refused", "throw:*", dup.startsWith("throw") ? "throw:*" : dup);
  if (dup === "ok") {
    const qq = listQuotations()[0]!;
    markQuotationSent(qq.id); markQuotationAccepted(qq.id);
    check("AM-39", "accepted duplicate-line quotation converts", "ok", tryCode(() => convertAcceptedQuotationToInvoice(qq.id, { warehouseId: c.wh })));
  }
  const q2 = createQuotation(q(c, [line(c.itemB, 1, 10)]));
  markQuotationSent(q2.id); markQuotationAccepted(q2.id);
  const { invoice } = convertAcceptedQuotationToInvoice(q2.id, { warehouseId: c.wh });
  cancelSalesInvoice(invoice.id);
  const again = convertAcceptedQuotationToInvoice(q2.id, { warehouseId: c.wh });
  check("AM-39", "re-invoice after cancelled invoice gives a new live invoice", true, again.invoice.id !== invoice.id && again.invoice.status !== "cancelled");
}

// ---------- CALC-13 cashbox / bank balance after receipts and payments ----------
{
  const c = setup();
  const bank = createBankAccount({ code: "BUSD", nameEn: "B", nameAr: "B", bankName: "B", accountNumber: "1", currency: "USD", status: "active", openingBalance: "1000" });
  const r1 = createReceiptPayment(rcpt(c, 250.5)); postReceiptPayment(r1.id);
  const r2 = createReceiptPayment(rcpt(c, 120, { funding: "bank", cashboxId: "", bankAccountId: bank.id })); postReceiptPayment(r2.id);
  const pi = createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemA, quantity: "3", unitPrice: "100" }] })); postPurchaseInvoice(pi.id);
  const p1 = createReceiptPayment(pay(c, 200, { purchaseInvoiceId: pi.id })); postReceiptPayment(p1.id);
  const p2 = createReceiptPayment(pay(c, 100, { funding: "bank", cashboxId: "", bankAccountId: bank.id, purchaseInvoiceId: pi.id })); postReceiptPayment(p2.id);
  check("CALC-13", "cashbox 250.5-200 = 50.5", 50.5, getCashboxById("cb-main")!.balance);
  check("CALC-13", "bank 1000+120-100 = 1020", 1020, getBankAccountById(bank.id)!.balance);
  check("CALC-13", "payment exceeding cashbox refused", "throw:insufficient-funds", tryCode(() => { const p = createReceiptPayment(pay(c, 60)); postReceiptPayment(p.id); }));
  const vr = tryCode(() => voidReceiptPayment(r1.id));
  check("CALC-13", "void receipt that would overdraw cashbox refused; cash stays 50.5", ["throw:insufficient-funds", 50.5], [vr, getCashboxById("cb-main")!.balance]);
  console.log("INFO cashbox after void attempt:", getCashboxById("cb-main")!.balance);
}

// ---------- AM-41 treasury history ----------
{
  const c = setup();
  __applyCashboxMovement("cb-main", 1, "open", "Opening", "افتتاحي", "adjustment");
  for (let i = 0; i < 505; i++) __applyCashboxMovement("cb-main", 1, `m${i}`, "m", "m");
  const box = getCashboxById("cb-main")!;
  check("AM-41", "movement history keeps opening line (506 movements)", 506, box.movements.length);
  const r = createReceiptPayment(rcpt(c, 10, { documentDate: "2026-01-05" })); postReceiptPayment(r.id);
  const mv = getCashboxById("cb-main")!.movements[0]!;
  check("AM-41", "movement dated at document date 2026-01-05", "2026-01-05", mv.at.slice(0, 10));
}

// ---------- AM-61 supplier bank currency / IBAN / whatsapp ----------
{
  setup();
  const s = addSupplier({ ...EMPTY_SUPPLIER_FORM, nameEn: "EGP Bank Sup", nameAr: "م", iban: "NOT-AN-IBAN", whatsapp: "abc", phone: "+20 100 000 0000" } as any);
  check("AM-61", "supplier bank currency selectable (not forced USD) — form has a currency field", true, "bankCurrency" in EMPTY_SUPPLIER_FORM || "currency" in EMPTY_SUPPLIER_FORM);
  console.log("INFO stored bank:", JSON.stringify(s.bank));
  const errs = validateSupplierForm({ ...EMPTY_SUPPLIER_FORM, nameEn: "X", iban: "NOT-AN-IBAN", whatsapp: "abc" } as any, "en");
  check("AM-61", "IBAN validated", true, "iban" in errs);
  check("AM-61", "WhatsApp validated", true, "whatsapp" in errs);
}

summary();
