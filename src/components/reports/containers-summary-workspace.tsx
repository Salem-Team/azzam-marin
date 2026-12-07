"use client";

import { useMemo, useState } from "react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { tif } from "@/i18n/import-finance";
import type { DateRangeValue } from "@/lib/date-range";
import {
  buildContainerSummaryRows,
  reportContainersByStatus,
  reportDelayedShipments,
  reportExpectedArrivals,
} from "@/lib/container-ops";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { useImportShipments } from "@/lib/import-shipments-store";
import { useLocale } from "@/providers/locale-provider";

export function ContainersSummaryWorkspace() {
  const { locale } = useLocale();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  useImportShipments();

  const byStatus = useMemo(() => reportContainersByStatus(), []);
  const expected = useMemo(() => reportExpectedArrivals(period), [period]);
  const delayed = useMemo(() => reportDelayedShipments(), []);
  const rows = useMemo(() => buildContainerSummaryRows(period), [period]);

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="am-text-page-title">{tif(locale, "rpt.csm.title")}</h1>
          <p className="mt-1 max-w-3xl text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "rpt.csm.summary")}
          </p>
        </div>
        <DateRangeFilter value={period} onChange={setPeriod} />
      </div>

      <div className="am-kpi-grid">
        {byStatus.map((s) => (
          <PageSurface key={s.status} fill={false} className="p-4">
            <p className="text-[12px] text-[var(--am-text-secondary)]">
              {s.status}
            </p>
            <p className="am-text-financial mt-2 text-[18px] font-bold" dir="ltr">
              {s.count}
            </p>
          </PageSurface>
        ))}
      </div>

      {delayed.length > 0 ? (
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] font-semibold">
            {tif(locale, "rpt.csm.delayed")}
          </p>
          <ul className="mt-2 space-y-1 text-[12px]">
            {delayed.slice(0, 8).map((d) => (
              <li key={d.shipmentId} dir="ltr" className="font-mono">
                {d.shipmentNumber} · {d.daysLate}d
              </li>
            ))}
          </ul>
        </PageSurface>
      ) : null}

      {expected.length > 0 ? (
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] font-semibold">
            {tif(locale, "rpt.csm.expected")}
          </p>
          <ul className="mt-2 space-y-1 text-[12px]">
            {expected.slice(0, 8).map((e) => (
              <li key={e.shipmentId} dir="ltr" className="font-mono">
                {e.shipmentNumber} · {e.expectedArrivalDate}
              </li>
            ))}
          </ul>
        </PageSurface>
      ) : null}

      <PageSurface fill={false} className="overflow-x-auto">
        <table className="w-full min-w-[52rem] text-start text-[12.5px]">
          <thead className="am-table-head">
            <tr>
              <th className="px-3 py-2.5">
                {tif(locale, "rpt.csm.col.container")}
              </th>
              <th className="px-3 py-2.5">
                {tif(locale, "rpt.csm.col.status")}
              </th>
              <th className="px-3 py-2.5">
                {tif(locale, "rpt.csm.col.expected")}
              </th>
              <th className="px-3 py-2.5">
                {tif(locale, "rpt.csm.col.actual")}
              </th>
              <th className="px-3 py-2.5">
                {tif(locale, "rpt.csm.col.goods")}
              </th>
              <th className="px-3 py-2.5">
                {tif(locale, "rpt.csm.col.profit")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-6 text-center text-[var(--am-text-secondary)]"
                >
                  {tif(locale, "ish.empty")}
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr
                  key={r.shipmentId}
                  className="border-t border-[var(--am-border-default)]"
                >
                  <td className="px-3 py-2">
                    <span className="font-mono" dir="ltr">
                      {r.shipmentNumber}
                    </span>
                    {r.containerNumber ? (
                      <span className="ms-2 text-[var(--am-text-secondary)]" dir="ltr">
                        {r.containerNumber}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2">{r.status}</td>
                  <td className="px-3 py-2" dir="ltr">
                    {r.expectedArrivalDate
                      ? formatIsoDate(r.expectedArrivalDate, locale)
                      : "—"}
                  </td>
                  <td className="px-3 py-2" dir="ltr">
                    {r.actualArrivalDate
                      ? formatIsoDate(r.actualArrivalDate, locale)
                      : "—"}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                    {formatMoney(r.goodsValueUsd, "USD", locale)}
                  </td>
                  <td className="px-3 py-2 text-[11px] text-[var(--am-text-secondary)]">
                    {tif(locale, "rpt.csm.profit.unavailable")}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </PageSurface>
    </PageFrame>
  );
}