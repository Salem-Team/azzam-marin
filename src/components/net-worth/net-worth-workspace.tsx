"use client";

import { useRef, useState } from "react";
import { Camera, Gauge, History, Info, Landmark, Scale, Wallet } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import {
  FinanceBanner,
  FinanceHome,
  FinanceKpiRow,
  FinanceSectionNav,
  HUB_INPUT,
  HUB_NUM,
  HUB_TD,
  HUB_TH,
  HUB_THEAD,
  HubEmpty,
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import { NetWorthTable } from "@/components/net-worth/net-worth-table";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tnw } from "@/i18n/net-worth";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { formatCount, formatDateTime, formatMoney, formatMoneyExact, formatShare } from "@/lib/format";
import { combinedNetWorth, computeNetWorth, saveNetWorthSnapshot, useNetWorthSnapshots } from "@/lib/net-worth-store";
import { netWorthSnapshotHref } from "@/lib/record-routes";
import { useSuppliers } from "@/lib/suppliers-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

function Inner() {
  // Render computes from many module stores — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const snapshots = useNetWorthSnapshots();
  useCashboxes();
  useBankAccounts();
  useCustomers();
  useSuppliers();
  const lock = useRef(createSubmitLock());
  const [saving, setSaving] = useState(false);
  const [notes, setNotes] = useState("");

  const f = mounted ? computeNetWorth() : null;
  const combined = f ? combinedNetWorth(f, "USD") : null;

  const tiles: HubKpi[] = [
    { id: "usd", icon: Wallet, tone: (f?.usd.netWorth ?? 0) < 0 ? "red" : "green", label: tnw(locale, "nw.kpi.usd"), value: formatMoney(f?.usd.netWorth ?? 0, "USD", locale), footer: tnw(locale, "nw.kpi.usdFoot"), valueTone: "neutral" },
    { id: "egp", icon: Landmark, tone: (f?.egp.netWorth ?? 0) < 0 ? "red" : "blue", label: tnw(locale, "nw.kpi.egp"), value: formatMoney(f?.egp.netWorth ?? 0, "EGP", locale), footer: tnw(locale, "nw.kpi.egpFoot"), valueTone: "neutral" },
    { id: "combined", icon: Scale, tone: "purple", label: tnw(locale, "nw.kpi.combined"), value: combined != null ? formatMoney(combined, "USD", locale) : "—", footer: combined != null ? tnw(locale, "nw.kpi.combinedFoot") : tnw(locale, "nw.noRate"), valueTone: "neutral" },
    { id: "coverage", icon: Gauge, tone: f && f.coverage < 0.8 ? "orange" : "green", label: tnw(locale, "nw.kpi.coverage"), value: f ? formatShare((f.coverage) * 100, locale) : "—", footer: tnw(locale, "nw.kpi.coverageFoot"), valueTone: "neutral" },
  ];

  function save() {
    if (!lock.current.tryAcquire()) return;
    try {
      saveNetWorthSnapshot(notes);
      toast.push(tnw(locale, "nw.saved"), "success");
      setSaving(false);
      setNotes("");
    } catch {
      toast.push(tnw(locale, "nw.err"), "error");
    } finally {
      lock.current.release();
    }
  }

  const rows = mounted ? snapshots : [];
  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={Scale}
          title={tnw(locale, "nw.title")}
          subtitle={tnw(locale, "nw.subtitle")}
          actions={
            <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setSaving(true)}>
              <Camera className="size-4" aria-hidden />
              {tnw(locale, "nw.save")}
            </button>
          }
        />
      </div>
      <FinanceKpiRow tiles={tiles} />
      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />
        <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <DashboardCard title={tnw(locale, "nw.current")} icon={<Scale className="size-3.5" aria-hidden />} headerTone="plain" className="min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-0">
            {f ? <NetWorthTable figures={f} /> : null}
            {f ? (
              <div className="flex flex-col gap-1 px-3.5 pb-3 text-[11.5px] text-[var(--am-text-muted)]">
                <p className="flex items-start gap-1.5">
                  <Info className="mt-px size-3.5 shrink-0" aria-hidden />
                  {tnw(locale, "nw.coverage", { pct: formatShare((f.coverage) * 100, locale), n: formatCount(f.stockLines, locale) })}
                </p>
                <p dir="auto">
                  {f.egpPerUsd
                    ? `${tnw(locale, "nw.combined", { rate: formatCount(f.egpPerUsd, locale) })}: ${formatMoneyExact(combinedNetWorth(f, "USD") ?? 0, "USD", locale)} · ${formatMoneyExact(combinedNetWorth(f, "EGP") ?? 0, "EGP", locale)}`
                    : tnw(locale, "nw.noRate")}
                </p>
              </div>
            ) : null}
          </DashboardCard>
          <DashboardCard title={tnw(locale, "nw.history")} icon={<History className="size-3.5" aria-hidden />} headerTone="plain" className="min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col p-0">
            {rows.length === 0 ? (
              <HubEmpty
                icon={Camera}
                message={tnw(locale, "nw.empty")}
                action={
                  <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setSaving(true)}>
                    <Camera className="size-4" aria-hidden />
                    {tnw(locale, "nw.save")}
                  </button>
                }
              />
            ) : (
              <>
                <div className="hidden min-w-0 overflow-x-auto md:block">
                  <table className="w-full min-w-[520px] text-[12.5px]">
                    <thead className={HUB_THEAD}>
                      <tr>
                        <th className={HUB_TH}>{tnw(locale, "nw.col.number")}</th>
                        <th className={HUB_TH}>{tnw(locale, "nw.col.takenAt")}</th>
                        <th className={cn(HUB_TH, "text-end")}>USD</th>
                        <th className={cn(HUB_TH, "text-end")}>EGP</th>
                        <th className={HUB_TH}>{tnw(locale, "nw.col.by")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((s) => (
                        <RecordTableRow key={s.id}>
                          <td className={HUB_TD}>
                            <StretchedRecordLink href={netWorthSnapshotHref(s.id)} label={s.number} className="font-mono font-bold text-[var(--am-blue-700)]">
                              <span dir="ltr">{s.number}</span>
                            </StretchedRecordLink>
                            {s.notes ? <span className="block max-w-[14rem] truncate text-[11px] text-[var(--am-text-muted)]">{s.notes}</span> : null}
                          </td>
                          <td className={cn(HUB_TD, "whitespace-nowrap")} dir="ltr">
                            {formatDateTime(s.takenAt, locale)}
                          </td>
                          <td className={cn(HUB_NUM, "font-bold")} dir="ltr">
                            {formatMoneyExact(s.figures.usd.netWorth, "USD", locale)}
                          </td>
                          <td className={cn(HUB_NUM, "font-bold")} dir="ltr">
                            {formatMoneyExact(s.figures.egp.netWorth, "EGP", locale)}
                          </td>
                          <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{locale === "ar" ? s.userNameAr || s.userNameEn : s.userNameEn || s.userNameAr}</td>
                        </RecordTableRow>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="flex flex-col divide-y divide-[var(--am-border-default)] md:hidden">
                  {rows.map((s) => (
                    <li key={s.id}>
                      <RecordCardLink href={netWorthSnapshotHref(s.id)} label={s.number} className="flex flex-col gap-1 px-3.5 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                            {s.number}
                          </span>
                          <span className="text-[11.5px] text-[var(--am-text-muted)]" dir="ltr">
                            {formatDateTime(s.takenAt, locale)}
                          </span>
                        </div>
                        <p className="flex justify-between gap-2 text-[12.5px] font-bold tabular-nums" dir="ltr">
                          <span>{formatMoneyExact(s.figures.usd.netWorth, "USD", locale)}</span>
                          <span>{formatMoneyExact(s.figures.egp.netWorth, "EGP", locale)}</span>
                        </p>
                      </RecordCardLink>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </DashboardCard>
        </div>
        <p className="text-[11px] text-[var(--am-text-muted)]">{tnw(locale, "nw.honesty")}</p>
      </div>
      <ModalDialog
        open={saving}
        onClose={() => setSaving(false)}
        size="md"
        title={tnw(locale, "nw.dialog.title")}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setSaving(false)}>
              {tnw(locale, "nw.cancel")}
            </button>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={save}>
              {tnw(locale, "nw.save")}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-2">
          <p className="text-[12.5px] text-[var(--am-text-secondary)]">{tnw(locale, "nw.dialog.hint")}</p>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{tnw(locale, "nw.dialog.notes")}</span>
            <input type="text" dir="auto" className={HUB_INPUT} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
        </div>
      </ModalDialog>
    </FinanceHome>
  );
}

export function NetWorthWorkspace() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
