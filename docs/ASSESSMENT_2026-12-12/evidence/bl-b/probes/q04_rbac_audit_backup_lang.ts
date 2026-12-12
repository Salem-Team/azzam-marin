// q04 — users/roles, persona gating at store level, audit-log coverage (§34), backup restore, language formatting, search perf (bl-b, 2026-12-12).
import { setup, inv, line, rcpt, directPi, tryCode } from "@/lib/test-support/finance-fixture";
import { check, info, summary } from "./hh";
import { createSettingsUser, updateSettingsUser, setSettingsUserStatus, listSettingsUsers, __resetUsersSettingsForTests } from "@/lib/settings/users-settings-store";
import * as usersStore from "@/lib/settings/users-settings-store";
import { setDemoPersona, getDemoPersona } from "@/lib/settings/demo-persona-store";
import { setRoleCostVisibility, canViewCostClass, __resetCostVisibilityPrefsForTests } from "@/lib/cost-visibility";
import { listClientActivity } from "@/lib/client-activity-store";
import { createItem, updateItem, itemToFormValues, getItemById, deleteItem, listItems } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { addExchangeRate } from "@/lib/exchange-rates-store";
import { issueStock, receiveStock, transferStock } from "@/lib/inventory-stock-store";
import { createWarehouse } from "@/lib/warehouses-store";
import { createSalesInvoice, postSalesInvoice, updateSalesInvoice, salesInvoiceToForm, cancelSalesInvoice } from "@/lib/sales-invoices-store";
import { createDirectPurchaseInvoice, postPurchaseInvoice, voidPurchaseInvoice } from "@/lib/purchase-invoices-store";
import { createReceiptPayment, postReceiptPayment } from "@/lib/receipts-payments-store";
import { updateCustomer, customerToForm, getCustomerById } from "@/lib/customers-store";
import { updateSupplier, supplierToFormValues, getSupplierById } from "@/lib/suppliers-store";
import { updateCompanySettings } from "@/lib/settings/company-settings-store";
import { validateBrowserBackup, applyBrowserBackup, exportBrowserBackup } from "@/lib/settings/browser-backup";
import { formatDateTime, formatMoney, formatTime } from "@/lib/format";
import { filterItems, DEFAULT_ITEM_FILTERS } from "@/lib/catalog-query";

// ---- Users (TA-02-01-01..05) ----
__resetUsersSettingsForTests();
const base = { nameEn: "Test", nameAr: "اختبار", role: "sales", status: "active", phone: "" } as const;
check("TA-02-01-01", "create user with invalid email refused", "throw:*", tryCode(() => createSettingsUser({ ...base, email: "not-an-email" } as never)));
check("TA-02-01-01", "create user with blank names refused", "throw:*", tryCode(() => createSettingsUser({ ...base, nameEn: "", nameAr: "", email: "blank@x.io" } as never)));
const u = createSettingsUser({ ...base, email: "s1@x.io" } as never);
check("TA-02-01-01", "duplicate email refused", "throw:duplicate-email", tryCode(() => createSettingsUser({ ...base, email: "S1@X.io" } as never)));
check("TA-02-01-02", "edit user role sales->accounts", "accounts", updateSettingsUser(u.id, { ...base, role: "accounts", email: "s1@x.io" } as never).role);
const admins = listSettingsUsers().filter((x) => x.role === "admin" && x.status === "active");
info("TA-02-01-02", "active admins", admins.map((a) => a.id));
check("TA-02-01-03", "disable user", "disabled", (setSettingsUserStatus(u.id, "disabled"), listSettingsUsers().find((x) => x.id === u.id)!.status));
check("TA-02-01-03", "delete user API exists", true, Object.keys(usersStore).some((k) => /delete|remove/i.test(k)));
check("TA-02-01-04", "role create/manage API exists", true, Object.keys(usersStore).some((k) => /role/i.test(k) && /create|update|save|set/i.test(k)));
check("TA-02-01-05", "permission definition API exists", true, Object.keys(usersStore).some((k) => /permission/i.test(k)));
info("TA-02-01", "users-store exports", Object.keys(usersStore));

// ---- Persona gating at store level (TA-02-*, TA-SEC-*, TA-RBAC-01) ----
{
  const c = setup({ cashUsd: 1000 });
  setDemoPersona("readonly");
  check("TA-SEC-05", "readonly persona: receiveStock refused at store", "throw:*", tryCode(() => receiveStock({ warehouseId: c.wh, itemId: c.itemA, qty: 1, reason: "x" })));
  check("TA-SEC-05", "readonly persona: post sales invoice refused", "throw:*", tryCode(() => postSalesInvoice(createSalesInvoice(inv(c, { lines: [line(c.itemA, 1, 10)] })).id)));
  setDemoPersona("warehouse_employee");
  check("TA-02-03-03", "warehouse_employee persona: sales invoice create refused", "throw:*", tryCode(() => createSalesInvoice(inv(c, { lines: [line(c.itemA, 1, 10)] }))));
  setDemoPersona("sales");
  check("TA-02-04-02", "sales persona: supplier payment refused", "throw:*", tryCode(() => { const x = createReceiptPayment({ type: "payment", partyType: "supplier", partyId: c.sup, funding: "cashbox", cashboxId: "cb-main", bankAccountId: "", amount: "1", currency: "USD", documentDate: "2026-02-01", notes: "" } as never); postReceiptPayment(x.id); }));
  __resetCostVisibilityPrefsForTests();
  check("AM-23", "sales persona cannot see item_cost by default", false, canViewCostClass("item_cost", "sales"));
  setRoleCostVisibility("sales", { item_cost: true });
  check("AM-23", "sales persona cannot self-grant item_cost (store refuses)", false, canViewCostClass("item_cost", "sales"));
  setDemoPersona("all");
  const acts = listClientActivity().filter((e: any) => /persona|permission|cost_visibility/.test(e.entityType));
  check("TA-34-02.19", "persona switch / visibility change logged", true, acts.length > 0);
  check("TA-34-03.1", "activity actor reflects selected persona (not fixed demo admin)", true, new Set(listClientActivity().map((e: any) => e.actorUserId)).size > 1);
}

// ---- Audit-log coverage (TA-34-02.xx, TA-34-03.x) ----
{
  const c = setup({ cashUsd: 1000 });
  const n = () => listClientActivity().length;
  const last = () => listClientActivity()[0] as any;
  const probe = (id: string, what: string, fn: () => unknown, needDiff = false) => {
    const before = n();
    const r = tryCode(fn);
    const added = n() - before;
    const ev = added > 0 ? last() : null;
    const ok = r === "ok" && added > 0 && !!ev?.actorUserId && /T\d\d:\d\d:\d\d/.test(ev?.createdAt ?? ev?.at ?? "") && (!needDiff || (ev.detailBefore != null && ev.detailAfter != null));
    check(id, `${what} -> logged${needDiff ? " with before/after" : ""}`, true, ok);
    if (!ok) info(id, `${what} detail`, { r, added, ev: ev && { entityType: ev.entityType, action: ev.action, before: ev.detailBefore, after: ev.detailAfter } });
  };
  probe("TA-34-02.01", "add item", () => createItem({ ...EMPTY_ITEM_FORM, itemCode: "AUD-1", nameEn: "aud", nameAr: "aud", itemType: "spare_part", unitOfMeasure: "pcs", minStock: "1", costUsd: "3", status: "active" } as never));
  const aud = listItems().find((i) => i.itemCode === "AUD-1")!;
  probe("TA-34-02.04", "edit item name", () => updateItem(aud.id, { ...itemToFormValues(aud), nameEn: "aud2" }), true);
  probe("TA-34-02.05", "edit item cost/sell price", () => updateItem(aud.id, { ...itemToFormValues(getItemById(aud.id)!), costUsd: "4", sellUsd: "9" }), true);
  probe("TA-34-02.06", "change FX rate", () => addExchangeRate({ egpPerUsd: "49", effectiveDate: "2026-11-01", notes: "" }), true);
  probe("TA-34-02.10", "add stock", () => receiveStock({ warehouseId: c.wh, itemId: c.itemA, qty: 2, reason: "audit" }));
  probe("TA-34-02.09", "issue stock", () => issueStock({ warehouseId: c.wh, itemId: c.itemA, qty: 1, reason: "audit" } as never));
  const wh2 = createWarehouse({ code: "WH-2", nameEn: "W2", nameAr: "W2", kind: "main", status: "active", addressEn: "", addressAr: "", notes: "" } as never).id;
  probe("TA-34-02.11", "transfer stock", () => transferStock({ fromWarehouseId: c.wh, toWarehouseId: wh2, itemId: c.itemA, qty: 1, reason: "audit" } as never));
  let siId = "";
  probe("TA-34-02.13", "create invoice", () => { siId = createSalesInvoice(inv(c, { lines: [line(c.itemA, 1, 10)] })).id; });
  probe("TA-34-02.14", "edit invoice", () => updateSalesInvoice(siId, { ...salesInvoiceToForm(require("@/lib/sales-invoices-store").getSalesInvoiceById(siId)) as any, notes: "edited" } as never), true);
  postSalesInvoice(siId);
  probe("TA-34-02.15", "cancel sales invoice", () => cancelSalesInvoice(siId));
  const pi = createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemA, quantity: "1", unitPrice: "5" }] })); postPurchaseInvoice(pi.id);
  probe("TA-34-02.15", "void purchase invoice", () => voidPurchaseInvoice(pi.id));
  probe("TA-34-02.16", "record payment (receipt create)", () => createReceiptPayment(rcpt(c, 5)));
  probe("TA-34-02.17", "edit customer", () => updateCustomer(c.cust, { ...customerToForm(getCustomerById(c.cust)!), phone: "0100" } as never), true);
  probe("TA-34-02.18", "edit supplier", () => updateSupplier(c.sup, { ...supplierToFormValues(getSupplierById(c.sup)!), phone: "0111" } as never), true);
  probe("TA-34-02.20", "change company settings", () => updateCompanySettings({ phone: "0222" } as never), true);
  probe("TA-34-02.03", "delete item", () => deleteItem(aud.id));
  const evs = listClientActivity() as any[];
  check("TA-34-03.7", "all events have ISO datetime with ms", true, evs.every((e) => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(e.createdAt ?? e.at)));
  info("TA-34-03", "sample event keys", Object.keys(evs[0] ?? {}));
  // cap
  const { recordClientActivity } = require("@/lib/client-activity-store");
  for (let i = 0; i < 600; i++) recordClientActivity({ entityType: "probe", entityId: "p" + i, action: "x", summaryEn: "x", summaryAr: "x" });
  check("AM-21", "activity log is not silently capped at 500", true, listClientActivity().length > 600);
}

// ---- Backup restore (TA-BK-03) ----
{
  const v1 = validateBrowserBackup(JSON.stringify({ formatVersion: 1, origin: "azzam-marine-erp-browser", keys: { "azzam-marine:sales-invoices:v1": "garbage{" } }));
  check("TA-BK-03", "backup with an unparsable store payload is rejected at validation", false, v1.ok);
  const exp = exportBrowserBackup();
  info("TA-BK-03", "export payload key count / formatVersion", exp ? [Object.keys(exp.keys).length, exp.formatVersion] : null);
  localStorage.setItem("azzam-marine:quotations:v1", JSON.stringify({ v: "after-backup" }));
  const keysInBackup = exp ? Object.keys(exp.keys) : [];
  info("TA-BK-03", "restore is merge: key created after backup and absent from it survives restore", { inBackup: keysInBackup.includes("azzam-marine:quotations:v1") });
  info("TA-BK-03", "applyBrowserBackup in non-real workspace", exp ? applyBrowserBackup(exp) : null);
}

// ---- Language formatting (TA-LANG-01/02) ----
{
  const iso = "2026-02-05T15:07:00.000Z";
  const en = formatDateTime(iso, "en");
  const ar = formatDateTime(iso, "ar");
  info("TA-LANG", "formatDateTime en / ar", [en, ar]);
  check("TA-LANG-02", "EN datetime is 12-hour (AM/PM)", true, /am|pm/i.test(en));
  check("TA-LANG-01", "AR datetime is 12-hour (ص/م)", true, /[صم]/.test(ar));
  info("TA-LANG", "formatMoney en/ar 1234.5 USD", [formatMoney(1234.5, "USD" as never, "en" as never), formatMoney(1234.5, "USD" as never, "ar" as never)]);
}

// ---- Search performance (TA-PERF-03) ----
{
  const base = listItems()[0]!;
  const many = Array.from({ length: 100000 }, (_, i) => ({ ...base, id: "x" + i, itemCode: "ITM-" + i, nameEn: "Part " + i, nameAr: "قطعة " + i, partNumber: "PN" + i, barcode: String(6220000000000 + i) }));
  const t0 = performance.now();
  const res = filterItems(many as never, { ...DEFAULT_ITEM_FILTERS, query: "PN99999" } as never, "en" as never, null);
  const ms = performance.now() - t0;
  info("TA-PERF-03", "filterItems over 100k in-memory items (ms, hits)", [Math.round(ms), res.length]);
  check("TA-PERF-03", "in-memory search over 100k < 2000 ms", true, ms < 2000);
  const bytes = JSON.stringify(many).length;
  info("TA-PERF-01", "100k items serialized bytes (localStorage quota ~5-10 MB)", bytes);
}
summary();
