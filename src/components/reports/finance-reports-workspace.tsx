"use client";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { tif } from "@/i18n/import-finance";
import { buildFinanceOverviewKpis } from "@/lib/finance-balances";
import { formatMoney } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

export function FinanceReportsWorkspace() {
  const { locale } = useLocale();
  const kpis = buildFinanceOverviewKpis();

  const cards = [
    { key: "fin.cashUsd", value: kpis.cashUsd, currency: "USD" as const },
    { key: "fin.cashEgp", value: kpis.cashEgp, currency: "EGP" as const },
    { key: "fin.bankUsd", value: kpis.bankUsd, currency: "USD" as const },
    { key: "fin.bankEgp", value: kpis.bankEgp, currency: "EGP" as const },
    { key: "fin.ar", value: kpis.accountsReceivable, currency: "USD" as const },
    { key: "fin.ap", value: kpis.accountsPayable, currency: "USD" as const },
  ];

  return (
    <PageFrame className="am-page--flow gap-3">
      <h1 className="am-text-page-title">{tif(locale, "rpt.fin.title")}</h1>
      <p className="text-[12px] text-[var(--am-text-secondary)]">
        {tif(locale, "fin.demoNote")}
      </p>
      <div className="am-kpi-grid">
        {cards.map((c) => (
          <PageSurface key={c.key} fill={false} className="p-4">
            <p className="text-[12px] text-[var(--am-text-secondary)]">
              {tif(locale, c.key as "fin.cashUsd")}
            </p>
            <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
              {formatMoney(c.value, c.currency, locale)}
            </p>
          </PageSurface>
        ))}
      </div>
    </PageFrame>
  );
}
