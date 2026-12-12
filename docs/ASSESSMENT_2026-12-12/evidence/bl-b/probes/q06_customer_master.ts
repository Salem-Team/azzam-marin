// q06 — customer master data (TA-08-02) and seeded scalar balances (DI-N2) (bl-b, 2026-12-12).
import { setup, tryCode } from "@/lib/test-support/finance-fixture";
import { check, info, summary } from "./hh";
import { createCustomer, getCustomerById, updateCustomer, customerToForm } from "@/lib/customers-store";
import { buildCustomerProfile, buildCustomersHub } from "@/lib/customers-hub";
import { buildCustomerBalanceRows } from "@/lib/finance-balances";
const c = setup();
const f = { code: "", nameEn: "Nile Yachts", nameAr: "يخوت النيل", countryCode: "EG", phone: "+20 100 000 0000", email: "", whatsapp: "", taxId: "", addressEn: "Port Said", addressAr: "بورسعيد", notes: "", status: "active" };
check("TA-08-02.a", "name required (blank EN/AR refused)", "throw:required", tryCode(() => createCustomer({ ...f, nameEn: "", nameAr: "" } as never)));
const r = createCustomer(f as never);
check("TA-08-02.b/c", "phone and address stored", ["+20 100 000 0000", "Port Said", "بورسعيد"], [r.phone, r.addressEn, r.addressAr]);
check("TA-08-02.d", "tax number optional (blank accepted) and stored when given", ["", "123-456"], [r.taxId, updateCustomer(r.id, { ...customerToForm(r), taxId: "123-456" } as never)!.taxId]);
check("TA-08-02.e", "code auto-assigned + other fields kept", true, !!r.code && r.countryCode === "EG");
// DI-N2: seeded scalars (12,500 / 8,000) must not appear as a balance when there are no documents
const seeded = getCustomerById(c.cust)!;
info("TA-08-02.e", "seed scalars on first mock customer", { totalSales: (seeded as any).totalSales, totalReceipts: (seeded as any).totalReceipts, balance: (seeded as any).balance });
check("TA-08-02.e/DI-N2", "derived AR for seeded customer with no documents = 0", 0, buildCustomerBalanceRows().find((x) => x.customerId === c.cust)!.outstandingUsd);
check("TA-08-02.e/DI-N2", "profile outstanding = 0 (scalars not shown)", { USD: 0, EGP: 0 }, buildCustomerProfile(c.cust).outstanding);
summary();
