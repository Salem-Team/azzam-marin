"use client";

import { HUB_NUM, HUB_TD, HUB_TH, HUB_THEAD } from "@/components/finance/finance-hub-ui";
import { tnw, type NetWorthKey } from "@/i18n/net-worth";
import { cn } from "@/lib/cn";
import { formatMoneyExact } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";
import type { NetWorthFigures } from "@/types/net-worth";

const ROWS: { key: "inventory" | "cash" | "bank" | "receivables" | "payables"; label: NetWorthKey; sign: 1 | -1 }[] = [
  { key: "inventory", label: "nw.row.inventory", sign: 1 },
  { key: "cash", label: "nw.row.cash", sign: 1 },
  { key: "bank", label: "nw.row.bank", sign: 1 },
  { key: "receivables", label: "nw.row.receivables", sign: 1 },
  { key: "payables", label: "nw.row.payables", sign: -1 },
];

/** Per-currency position table — never blends USD and EGP. */
export function NetWorthTable({ figures, compare }: { figures: NetWorthFigures; compare?: NetWorthFigures }) {
  const { locale } = useLocale();
  const m = (v: number, c: "USD" | "EGP") => formatMoneyExact(v, c, locale);
  const delta = (v: number, c: "USD" | "EGP") => (
    <span className={cn("block text-[11px] font-semibold", v > 0 ? "text-[var(--am-success-600)]" : v < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]")}>
      {v > 0 ? "+" : v < 0 ? "−" : ""}
      {m(Math.abs(v), c)}
    </span>
  );
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full min-w-[480px] text-[12.5px]">
        <thead className={HUB_THEAD}>
          <tr>
            <th className={HUB_TH}>{tnw(locale, "nw.col.item")}</th>
            <th className={cn(HUB_TH, "text-end")}>USD</th>
            <th className={cn(HUB_TH, "text-end")}>EGP</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.key} className="border-b border-[var(--am-border-default)]">
              <td className={cn(HUB_TD, "font-semibold text-[var(--am-text-primary)]")}>{tnw(locale, r.label)}</td>
              {(["usd", "egp"] as const).map((c) => {
                const cur = c === "usd" ? "USD" : "EGP";
                const v = figures[c][r.key];
                return (
                  <td key={c} className={cn(HUB_NUM, r.sign < 0 && v > 0 && "text-[var(--am-danger-600)]")} dir="ltr">
                    {r.sign < 0 && v > 0 ? "−" : ""}
                    {m(v, cur)}
                    {compare ? delta(r.sign * (compare[c][r.key] - v), cur) : null}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr className="bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]">
            <td className={cn(HUB_TD, "font-extrabold text-[var(--am-text-primary)]")}>{tnw(locale, "nw.row.netWorth")}</td>
            {(["usd", "egp"] as const).map((c) => {
              const cur = c === "usd" ? "USD" : "EGP";
              const v = figures[c].netWorth;
              return (
                <td key={c} className={cn(HUB_NUM, "text-[14px] font-extrabold", v < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-primary)]")} dir="ltr">
                  {m(v, cur)}
                  {compare ? delta(compare[c].netWorth - v, cur) : null}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
