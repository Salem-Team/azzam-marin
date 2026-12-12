// AM-09 probe (adapted 2026-12-12 assessment): corrupt payload, then a normal save. Original must survive (in key or quarantine copy).
import "@/lib/test-support/install-local-storage";
const raw = globalThis.localStorage;
const P = {
  audit: ["azzam-marine:supplier-audit:v1", '{"version":1,"events":[{"id":"REAL-AUDIT-1","at":"2026-01-01T00:00:00Z","action":"create","supplierId":"sup-x","actor":"u1"},{"trunc'],
  close: ["azzam-marine:fiscal-closes:v1", '{"version":1,"records":[{"id":"fyc-0001","fiscalYearId":"REAL","trunc'],
  appr: ["azzam-marine:approval-requests:v1", JSON.stringify({ version: 2, records: [{ id: "REAL-APR-1" }] })],
  pmeta: ["azzam-marine:partners-meta:v1", '{"ownershipMethod":"manual_schedule","version":1,"trunc'],
  pcontrib: ["azzam-marine:partner-contributions:v1", JSON.stringify({ version: 2, records: [{ id: "REAL-CONTRIB-1" }] })],
  txf: ["azzam-marine:tx-feedback-history:v1", JSON.stringify({ version: 2, items: [{ id: "REAL-TXF-1" }] })],
} as const;
for (const [k, v] of Object.values(P)) raw.setItem(k, v);
function q(key: string, payload: string) {
  let n = 0;
  for (let i = 0; i < raw.length; i++) { const k = raw.key(i)!; if (k.startsWith("azzam-marine:quarantine:v1:")) { const v = JSON.parse(raw.getItem(k)!); if (v.key === key && v.raw === payload) n++; } }
  return n;
}
function report(store: string, [key, payload]: readonly [string, string], err?: string) {
  const a = raw.getItem(key) ?? "";
  console.log(JSON.stringify({ store, originalInKey: a === payload, quarantined: q(key, payload), preserved: a === payload || q(key, payload) > 0, saveError: err ?? null, after: a.slice(0, 100) }));
}
(async () => {
  const audit = await import("@/lib/suppliers/supplier-audit");
  let e: string | undefined;
  try { audit.recordSupplierAudit({ action: "update" as never, supplierId: "sup-y" }); } catch (x) { e = (x as Error).message; }
  report("supplier-audit", P.audit, e); e = undefined;

  const fy = await import("@/lib/fiscal-years-store");
  const fc = await import("@/lib/fiscal-close-store");
  try { const rec = fy.createFiscalYear({ code: "FY-P", nameEn: "P", nameAr: "P", startDate: "2025-01-01", endDate: "2025-12-31" } as never); fc.executeFiscalClose(rec.id, "2025-12-31"); } catch (x) { e = (x as Error).message; }
  report("fiscal-close", P.close, e); e = undefined;

  const pc = await import("@/lib/partners-capital-store");
  try { pc.setOwnershipMethod("capital_pro_rata"); } catch (x) { e = (x as Error).message; }
  report("partners-meta", P.pmeta, e); e = undefined;
  try { const p = pc.createPartner({ nameEn: "P1", nameAr: "ش", status: "active" } as never); pc.appendContribution({ partnerId: p.id, amount: 100, date: "2026-01-01", currency: "EGP" } as never); } catch (x) { e = (x as Error).message; }
  report("partner-contributions", P.pcontrib, e); e = undefined;

  (globalThis as unknown as { window: unknown }).window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; } }; // let window-gated tx-feedback persister run
  const tf = await import("@/lib/transaction-feedback-store");
  try { tf.pushTransactionFeedback({ tone: "info", titleEn: "t", titleAr: "t" } as never); } catch (x) { e = (x as Error).message; }
  report("tx-feedback", P.txf, e); e = undefined;

  const ap = await import("@/lib/approvals-store");
  ap.listApprovalRequests();
  const fns = Object.keys(ap).filter((k) => /^(create|submit|request)/i.test(k));
  console.log(JSON.stringify({ approvalsMutators: fns }));
  try { ap.createApprovalRequest({ operationType: "price_change" as never, entityType: "item", entityId: "item-001", originalValue: "1", proposedValue: "2", reason: "r", asDraft: true }); } catch (x) { e = (x as Error).message; }
  report("approval-requests", P.appr, e); e = undefined;
  setTimeout(() => process.exit(0), 50);
})();
