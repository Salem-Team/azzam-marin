// Backup → mutate → restore round trip on actual stored data (real workspace). Compares every azzam-marine key.
import "@/lib/test-support/install-local-storage";
import { EMPTY_CUSTOMER_FORM, createCustomer, listCustomers } from "@/lib/customers-store";
import { listItems } from "@/lib/items-store";
import { listSuppliers } from "@/lib/suppliers-store";
import { listWarehouses } from "@/lib/warehouses-store";
import { createQuotation, listQuotations } from "@/lib/quotations-store";
import { createBrand, listBrands } from "@/lib/brands-store";
import { createApprovalRequest } from "@/lib/approvals-store";
import { listPriceLists } from "@/lib/price-lists-store";
import { listClientActivity } from "@/lib/client-activity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { applyBrowserBackup, browserBackupToCsv, exportBrowserBackup, validateBrowserBackup } from "@/lib/settings/browser-backup";
import { listQuarantinedPayloads } from "@/lib/browser-entity-store";

const raw = globalThis.localStorage;
const snap = () => { const m = new Map<string, string>(); for (let i = 0; i < raw.length; i++) { const k = raw.key(i)!; if (k.startsWith("azzam-marine:")) m.set(k, raw.getItem(k)!); } return m; };
const out: Record<string, unknown> = {};

// 1. baseline real data
listItems(); listSuppliers(); listWarehouses(); listPriceLists();
const cust = listCustomers()[0]!;
const item = listItems()[0]!;
createCustomer({ ...EMPTY_CUSTOMER_FORM, nameEn: "Baseline Cust", nameAr: "أساس" } as never);
createQuotation({ customerId: cust.id, quoteDate: "2026-12-01", validUntil: "2026-12-31", currency: "USD", notes: "baseline", lines: [{ itemId: item.id, quantity: "1", unitPrice: "10", discount: "0" }] });
const S0 = snap();
const payload = exportBrowserBackup()!;
const csv = browserBackupToCsv(payload);
out.exportedKeys = Object.keys(payload.keys).length;
out.baselineKeys = S0.size;
out.baselineKeysMissingFromExport = [...S0.keys()].filter((k) => !(k in payload.keys));

// 2. mutate after backup
createCustomer({ ...EMPTY_CUSTOMER_FORM, nameEn: "After-backup Cust", nameAr: "بعد" } as never);
createQuotation({ customerId: cust.id, quoteDate: "2026-12-02", validUntil: "2026-12-31", currency: "USD", notes: "after", lines: [{ itemId: item.id, quantity: "3", unitPrice: "10", discount: "0" }] });
createBrand({ nameEn: "AfterBrand", nameAr: "علامة" });           // key absent at backup time
try { createApprovalRequest({} as never); } catch { /* ignore */ }
raw.setItem("azzam-marine:quarantine:v1:probe:zz", JSON.stringify({ key: "azzam-marine:probe", reason: "unparseable", at: new Date().toISOString(), raw: "x" }));
raw.setItem("azzam-marine:items:v1", "{corrupted after backup");

// 3. restore via CSV path (what the UI uses)
const v = validateBrowserBackup(csv);
out.csvValid = v.ok;
const applied = v.ok ? applyBrowserBackup(v.payload) : false;
out.applied = applied;
const S1 = snap();
const diffs: string[] = [];
for (const [k, val] of S0) if (S1.get(k) !== val) diffs.push(`changed:${k}`);
for (const k of S1.keys()) if (!S0.has(k)) diffs.push(`extra-after-restore:${k}`);
out.diffAfterRestore_beforeAnyAppWrite = diffs;

// 4. UI does logClientActivity BEFORE reloading (backup-restore-workspace.tsx applyImport)
const before = raw.getItem("azzam-marine:client-activity:v1");
logClientActivity({ entityType: "browser_backup", entityId: "import", action: "import", summaryEn: "Restored", summaryAr: "استعادة" });
const after = JSON.parse(raw.getItem("azzam-marine:client-activity:v1")!).records as Array<{ summaryEn: string }>;
const restoredActs = (JSON.parse(before!).records as Array<{ summaryEn: string }>).map((r) => r.summaryEn);
out.activityAfterRestoreLog = {
  restoredLogEntries: restoredActs.length,
  afterUiLogEntries: after.length,
  postBackupEntriesResurrected: after.filter((r) => /After-backup|AfterBrand|Brand/.test(r.summaryEn) || r.summaryEn.includes("CUS-004")).map((r) => r.summaryEn),
  restoredLogPreserved: restoredActs.every((s) => after.some((r) => r.summaryEn === s)) && after.length === restoredActs.length + 1,
};
// 5. per-key validation: a backup carrying a garbage value for a business key
const bad = { ...payload, keys: { ...payload.keys, "azzam-marine:sales-invoices:v1": "NOT JSON AT ALL", "azzam-marine:customers:v1": JSON.stringify({ version: 1, records: [{ bogus: true }] }) } };
const vb = validateBrowserBackup(JSON.stringify(bad));
out.perKeyValidation = { garbageBackupAccepted: vb.ok, appliedGarbage: vb.ok ? applyBrowserBackup(vb.payload) : false, salesKeyNow: raw.getItem("azzam-marine:sales-invoices:v1") };
out.quarantinedNow = listQuarantinedPayloads().map((q) => q.key);
console.log(JSON.stringify(out, null, 1));
