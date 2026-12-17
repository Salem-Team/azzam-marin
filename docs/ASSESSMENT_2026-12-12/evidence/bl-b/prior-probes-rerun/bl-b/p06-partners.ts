// AM-24 / AM-57 partners
import "@/lib/test-support/install-local-storage";
import * as P from "@/lib/partners-capital-store";
P.__resetPartnersCapitalStoreForTests();
const mk = (n: string) => P.createPartner({ nameEn: n, nameAr: n, email: "", phone: "", nationalId: "", notes: "", status: "active" } as any);
const [a, b, c] = [mk("A"), mk("B"), mk("C")];
for (const p of [a, b, c]) { try { P.appendContribution({ partnerId: p.id, amount: 1000, currency: "EGP", contributionDate: "2026-01-01", status: "posted" }); } catch (e: any) { console.log("contrib err", e.message); } }
P.setOwnershipMethod("capital_pro_rata");
const own = P.resolveOwnershipAsOf("2026-06-01");
console.log("pro-rata ownership 3 equal partners:", own, "sum", Object.values(own).reduce((s, x) => s + x, 0));
try {
  const d = P.recordProfitDistribution({ fiscalYearId: "fy-1", fiscalYearCode: "FY1", distributableProfit: 100000, distributionDate: "2026-06-01" });
  const alloc = d.lines.reduce((s, l) => s + l.allocatedAmount, 0);
  console.log("distribute 100,000 -> allocated sum", alloc, "leak", Math.round((100000 - alloc) * 100) / 100);
} catch (e: any) { console.log("dist err", e.message); }
try { P.recordProfitDistribution({ fiscalYearId: "fy-1", fiscalYearCode: "FY1", distributableProfit: 100000.01, distributionDate: "2026-06-02" }); console.log("duplicate FY distribution accepted"); } catch (e: any) { console.log("duplicate FY distribution (+0.01) refused:", e.message); }
// USD-currency distribution counted into EGP entitlement?
try { const du = P.recordProfitDistribution({ fiscalYearId: "fy-2", fiscalYearCode: "FY2", distributableProfit: 300, currency: "USD", distributionDate: "2026-07-01" }); const st = P.partnerStatement(a.id); console.log("USD 300 distribution -> partner A entitlementToDate", st?.entitlementToDate, "(raw USD 99.99 + EGP 33,330 summed? => mixed if ~33429.99)"); } catch (e: any) { console.log("usd dist", e.message); }
// AM-57 manual schedule validation
for (const pcts of [{ [a.id]: 150, [b.id]: -50 }, { [a.id]: 60, "ptr-ghost": 40 }]) {
  try { P.addOwnershipScheduleEntry({ effectiveDate: "2026-02-01", partnerPercentages: pcts }); console.log("schedule accepted:", JSON.stringify(pcts)); } catch (e: any) { console.log("schedule refused", JSON.stringify(pcts), e.message); }
}
try { P.addOwnershipScheduleEntry({ effectiveDate: "not-a-date", partnerPercentages: { [a.id]: 100 } }); console.log("schedule with effectiveDate 'not-a-date' accepted"); } catch (e: any) { console.log("bad date refused", e.message); }
