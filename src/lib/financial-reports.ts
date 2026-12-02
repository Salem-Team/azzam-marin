import {
  buildCustomerBalanceRows,
  buildFinanceOverviewKpis,
  buildSupplierBalanceRows,
} from "@/lib/finance-balances";

export interface FinancialSnapshotRow {
  labelEn: string;
  labelAr: string;
  usd: number;
  egp: number;
}

export function buildFinancialSnapshot(): FinancialSnapshotRow[] {
  const kpi = buildFinanceOverviewKpis();
  const ar = buildCustomerBalanceRows().reduce((s, r) => s + r.balance, 0);
  const ap = buildSupplierBalanceRows().reduce(
    (s, r) => s + Math.max(0, r.balance),
    0,
  );
  return [
    {
      labelEn: "Cash on hand (USD)",
      labelAr: "النقد في الصندوق (دولار)",
      usd: kpi.cashUsd,
      egp: 0,
    },
    {
      labelEn: "Cash on hand (EGP)",
      labelAr: "النقد في الصندوق (جنيه)",
      usd: 0,
      egp: kpi.cashEgp,
    },
    {
      labelEn: "Bank balances (USD)",
      labelAr: "أرصدة البنوك (دولار)",
      usd: kpi.bankUsd,
      egp: 0,
    },
    {
      labelEn: "Bank balances (EGP)",
      labelAr: "أرصدة البنوك (جنيه)",
      usd: 0,
      egp: kpi.bankEgp,
    },
    {
      labelEn: "Accounts receivable (USD est.)",
      labelAr: "ذمم مدينة (تقديري بالدولار)",
      usd: ar,
      egp: 0,
    },
    {
      labelEn: "Accounts payable (USD est.)",
      labelAr: "ذمم دائنة (تقديري بالدولار)",
      usd: ap,
      egp: 0,
    },
  ];
}

export function exportFinancialSnapshotCsv(
  rows: readonly FinancialSnapshotRow[],
): string {
  const header = "label,usd,egp";
  const body = rows.map((r) =>
    [`${r.labelEn}`, String(r.usd), String(r.egp)].join(","),
  );
  return [header, ...body].join("\n");
}