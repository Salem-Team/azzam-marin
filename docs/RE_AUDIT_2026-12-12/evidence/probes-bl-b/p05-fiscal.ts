// AM-07 / AM-27 / AM-57 / "closing uses current date instead of approved closing date"
import "@/lib/test-support/install-local-storage";
import * as FY from "@/lib/fiscal-years-store";
import * as FC from "@/lib/fiscal-close-store";
import * as S from "@/lib/inventory-stock-store";
import { __resetItemsStoreForTests } from "@/lib/items-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";
import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import { buildPreCloseChecks, preCloseCounts } from "@/lib/fiscal-year-hub";
__resetItemsStoreForTests(); __resetWarehousesStoreForTests(INITIAL_WAREHOUSES); S.__resetInventoryStockStoreForTests();
FY.__resetFiscalYearsStoreForTests([]); FC.__resetFiscalCloseStoreForTests();
const mk = (code: string, s: string, e: string) => { try { return FY.createFiscalYear({ code, nameEn: code, nameAr: code, startDate: s, endDate: e }); } catch (err: any) { console.log(`create ${code} ${s}..${e} -> refused ${err.message}`); return null; } };
const fy25 = mk("FY2025", "2025-01-01", "2025-12-31")!;
const fy26 = mk("FY2026", "2026-01-01", "2026-12-31")!;
const fy99 = mk("FY2099", "2099-01-01", "2099-12-31")!;
mk("FY2025", "2030-01-01", "2030-12-31"); // duplicate code
mk("FYBAD", "2031-13-45", "2031-99-99"); // invalid date format
mk("FYBAD2", "31/01/2032", "abc");
console.log("FY list:", FY.listFiscalYears().map((y) => `${y.code}[${y.startDate}..${y.endDate}]`).join(", "));
console.log("current FY (today", new Date().toISOString().slice(0, 10), ") =", FY.getCurrentFiscalYear()?.code);
// Stock received today (2026-12) — belongs to FY2026, not to FY2025 year-end
S.receiveStock({ warehouseId: "wh-main", itemId: "item-001", qty: 10 });
// close future year FY2099 first (out of order, future)
const checks99 = buildPreCloseChecks(fy99, { cash: { EGP: { reconciled: true }, USD: { reconciled: true } }, profit: { costIncomplete: false } } as any);
console.log("pre-close FY2099 blockers:", preCloseCounts(checks99).blockers, "warnings:", checks99.filter((c) => c.severity === "warning").map((c) => c.id));
try { const r = FC.executeFiscalClose(fy99.id, "2099-12-31"); console.log("closed FUTURE FY2099 (expected refusal):", r.close.closingDate, "status", FY.getFiscalYearById(fy99.id)?.status); } catch (e: any) { console.log("FY2099 close refused", e.message); }
// Close FY2025 with approved closing date 2025-12-31
const r25 = FC.executeFiscalClose(fy25.id, "2025-12-31");
console.log("FY2025 close: closingDate", r25.close.closingDate, "| snapshot.capturedAt", r25.close.snapshot.capturedAt, "| closedAt", r25.close.closedAt, "| FY.closedAt", FY.getFiscalYearById(fy25.id)?.closedAt);
console.log("  snapshot inventory qty =", r25.close.snapshot.inventory.totalQty, "(expected 0: all stock received 2026-12, after FY2025 end)");
console.log("  opening created for:", r25.opening?.fiscalYearCode, "balances.capturedAt", r25.opening?.balances.capturedAt);
// closing date outside the year accepted?
const fyX = mk("FYX", "2027-01-01", "2027-12-31")!;
try { const rx = FC.executeFiscalClose(fyX.id, "2020-05-05"); console.log("FYX (2027) closed with closingDate 2020-05-05 accepted:", rx.close.closingDate); } catch (e: any) { console.log("bad closing date refused", e.message); }
// Next FY created after close -> opening never created
FY.__resetFiscalYearsStoreForTests([]); FC.__resetFiscalCloseStoreForTests();
const a = mk("FYA", "2024-01-01", "2024-12-31")!; FC.executeFiscalClose(a.id, "2024-12-31");
const b = mk("FYB", "2025-01-01", "2025-12-31")!;
console.log("AM-27: FYB created after FYA close -> opening for FYB:", FC.getOpeningBalanceForYear(b.id) ? "exists" : "MISSING");
