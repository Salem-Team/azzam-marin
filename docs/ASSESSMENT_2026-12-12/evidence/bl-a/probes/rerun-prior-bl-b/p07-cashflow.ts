// AM-26: opening balance counted as cash inflow; formulaOk tautology
import "@/lib/test-support/install-local-storage";
import { __resetCashboxesStoreForTests, createCashbox } from "@/lib/cashboxes-store";
import { __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import { buildCashFlowStatement } from "@/lib/cash-flow-statement";
import { buildCashFlowReport } from "@/lib/financial-reports-hub";
__resetCashboxesStoreForTests([]); __resetBankAccountsStoreForTests([]);
createCashbox({ code: "CB-T", nameEn: "T", nameAr: "T", currency: "EGP", openingBalance: "50000", status: "active" } as any);
const st = buildCashFlowStatement().byCurrency.find((c) => c.currency === "EGP")!;
console.log("all-time: opening", st.opening, "inflows", st.inflows, "closing", st.closing, "formulaOk", st.formulaOk, "(expected opening 50000, inflows 0)");
const today = new Date(); const period = { preset: "custom", start: new Date(today.getFullYear(), today.getMonth(), 1), end: today } as any;
const rep = buildCashFlowReport(period, "EGP");
console.log("this month: opening", rep.opening, "inflows", rep.inflows, "inflowByClass", JSON.stringify(rep.inflowByClass), "formulaOk", rep.formulaOk);
