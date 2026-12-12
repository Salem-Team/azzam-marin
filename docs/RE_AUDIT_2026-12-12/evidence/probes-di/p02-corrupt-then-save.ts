// AM-09 probe: custom-parser stores that do not overwrite at load — do they destroy the unreadable payload on the next save?
import "@/lib/test-support/install-local-storage";
const raw = globalThis.localStorage;
const BAD_AUDIT = '{"version":1,"events":[{"id":"REAL-AUDIT-1","at":"2026-01-01T00:00:00Z","action":"create","supplierId":"sup-x","actor":"u1"},{"trunc';
const BAD_CLOSE = '{"version":1,"records":[{"id":"fyc-0001","fiscalYearId":"REAL","trunc';
raw.setItem("azzam-marine:supplier-audit:v1", BAD_AUDIT);
raw.setItem("azzam-marine:fiscal-closes:v1", BAD_CLOSE);
function quarantinedFor(key: string, payload: string) {
  let n = 0;
  for (let i = 0; i < raw.length; i++) { const k = raw.key(i)!; if (k.startsWith("azzam-marine:quarantine:v1:")) { const v = JSON.parse(raw.getItem(k)!); if (v.key === key && v.raw === payload) n++; } }
  return n;
}
(async () => {
  const audit = await import("@/lib/suppliers/supplier-audit");
  audit.recordSupplierAudit({ action: "update" as never, supplierId: "sup-y" });
  const a = raw.getItem("azzam-marine:supplier-audit:v1")!;
  console.log(JSON.stringify({ store: "supplier-audit", originalSurvives: a === BAD_AUDIT || a.includes("REAL-AUDIT-1"), quarantined: quarantinedFor("azzam-marine:supplier-audit:v1", BAD_AUDIT), after: a.slice(0, 140) }));

  const fy = await import("@/lib/fiscal-years-store");
  const fc = await import("@/lib/fiscal-close-store");
  const rec = fy.createFiscalYear({ code: "FY-P", nameEn: "P", nameAr: "P", startDate: "2025-01-01", endDate: "2025-12-31" });
  try { fc.executeFiscalClose(rec.id, "2025-12-31"); } catch (e) { console.log("close threw", (e as Error).message); }
  const c = raw.getItem("azzam-marine:fiscal-closes:v1")!;
  console.log(JSON.stringify({ store: "fiscal-close", originalSurvives: c === BAD_CLOSE, quarantined: quarantinedFor("azzam-marine:fiscal-closes:v1", BAD_CLOSE), after: c.slice(0, 140) }));
})();
