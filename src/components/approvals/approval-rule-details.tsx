"use client";

"use no memo";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  AlarmClock,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Gauge,
  Hourglass,
  Info,
  ListChecks,
  NotebookPen,
  Pencil,
  Percent,
  Power,
  ShieldCheck,
  Trash2,
  UserRoundCheck,
  Workflow,
  XCircle,
} from "lucide-react";

import { ApprovalDialogs, type ApprovalDialogState } from "@/components/approvals/approval-dialogs";
import {
  ApprovalStatusBadge,
  EmptyState,
  formatDuration,
  HonestyNote,
  opLabel,
  personName,
  requestCode,
  roleName,
  ruleThresholdLabel,
  TH,
  THEAD,
  transactionRef,
} from "@/components/approvals/approvals-shared";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame } from "@/components/layout/page-frame";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tap } from "@/i18n/approvals";
import {
  APPROVAL_OPERATION_META,
  decisionHours,
  isAwaitingDecision,
  setApprovalRuleStatus,
  useApprovalRequests,
  useApprovalRules,
  useApprovalsHydrated,
} from "@/lib/approvals-store";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime, formatIsoDate, formatShare } from "@/lib/format";
import { approvalRequestDetailsHref, approvalRuleDetailsHref } from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

function InfoRow({ icon: Icon, label, value, ltr }: { icon: typeof Info; label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{label}</p>
        <div className="break-words text-[13px] font-semibold text-[var(--am-text-primary)]" dir={ltr ? "ltr" : undefined}>
          {value || "—"}
        </div>
      </div>
    </div>
  );
}

function RuleDetailsInner({ ruleId }: { ruleId: string }) {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const mounted = useClientMounted();
  const hydrated = useApprovalsHydrated();
  const rules = useApprovalRules();
  const requests = useApprovalRequests();
  const [dialog, setDialog] = useState<ApprovalDialogState | null>(null);

  if (!mounted || !hydrated) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
      </PageFrame>
    );
  }

  const rule = rules.find((r) => r.id === ruleId);
  if (!rule) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={Workflow} label={tap(locale, "apw.r.notFound")} />
        <Link href="/approvals" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tap(locale, "apw.r.back")}
        </Link>
      </PageFrame>
    );
  }

  const meta = APPROVAL_OPERATION_META[rule.operationType];
  const active = rule.status === "active";
  const today = new Date().toISOString().slice(0, 10);
  const scheduled = rule.effectiveDate > today;
  const linked = requests
    .filter((r) => r.ruleId === rule.id || (r.steps ?? []).some((s) => s.ruleId === rule.id))
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  const pending = linked.filter((r) => isAwaitingDecision(r.status)).length;
  const approved = linked.filter((r) => r.status === "approved").length;
  const rejected = linked.filter((r) => r.status === "rejected").length;
  const durations = linked.map(decisionHours).filter((v): v is number => v != null);
  const avg = durations.length ? durations.reduce((t, v) => t + v, 0) / durations.length : null;
  const rate = approved + rejected > 0 ? (approved / (approved + rejected)) * 100 : null;
  const chain = rules
    .filter((r) => r.operationType === rule.operationType)
    .sort((a, b) => a.sequence - b.sequence || (a.threshold ?? -1) - (b.threshold ?? -1));

  function toggle() {
    setApprovalRuleStatus(rule!.id, active ? "inactive" : "active");
    toast.push(tap(locale, "apw.toast.ruleStatus"));
  }

  const kpis = [
    { id: "total", icon: ListChecks, tone: "blue" as const, label: tap(locale, "apw.r.kpi.total"), value: formatCount(linked.length, locale), footer: tap(locale, "apw.r.kpi.totalFoot") },
    { id: "pending", icon: Hourglass, tone: "orange" as const, label: tap(locale, "apw.r.kpi.pending"), value: formatCount(pending, locale), footer: roleName(locale, rule) },
    { id: "approved", icon: CheckCircle2, tone: "green" as const, label: tap(locale, "apw.r.kpi.approved"), value: formatCount(approved, locale), footer: opLabel(locale, rule.operationType) },
    { id: "rejected", icon: XCircle, tone: "red" as const, label: tap(locale, "apw.r.kpi.rejected"), value: formatCount(rejected, locale), footer: opLabel(locale, rule.operationType) },
    { id: "rate", icon: Percent, tone: "purple" as const, label: tap(locale, "apw.r.kpi.rate"), value: rate == null ? "—" : formatShare(rate, locale), footer: `${formatCount(approved + rejected, locale)} / ${formatCount(linked.length, locale)}` },
    { id: "avg", icon: AlarmClock, tone: "blue" as const, label: tap(locale, "apw.r.kpi.avg"), value: formatDuration(locale, avg), footer: tap(locale, "apw.kpi.durationFoot") },
  ];

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link href="/approvals" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tap(locale, "apw.r.back")}
              </Link>
            }
            title={<span dir="ltr">{rule.code}</span>}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-bold text-white">{opLabel(locale, rule.operationType)}</span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                    active ? "bg-emerald-400/20 text-emerald-100" : "bg-white/15 text-white/80",
                  )}
                >
                  <span className={cn("size-1.5 rounded-full", active ? "bg-emerald-300" : "bg-white/60")} aria-hidden />
                  {tap(locale, !active ? "apw.rules.inactive" : scheduled ? "apw.rules.scheduled" : "apw.rules.active")}
                </span>
                <span className="text-white/75" dir="ltr">{ruleThresholdLabel(locale, rule)}</span>
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <Workflow className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog({ kind: "deleteRule", ruleId: rule.id })} aria-label={tap(locale, "apw.act.delete")}>
                  <Trash2 className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tap(locale, "apw.act.delete")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={toggle}>
                  <Power className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tap(locale, active ? "apw.act.deactivate" : "apw.act.activate")}</span>
                </button>
                <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setDialog({ kind: "rule", ruleId: rule.id })}>
                  <Pencil className="size-3.5" aria-hidden />
                  <span className="hidden sm:inline">{tap(locale, "apw.act.edit")}</span>
                </button>
              </>
            }
          />
          <div className="am-dash-kpi-overlap relative z-10">
            <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
              {kpis.map(({ id, ...k }) => (
                <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                  <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} />
                </div>
              ))}
            </div>
          </div>
        </div>

        <HonestyNote className="relative z-[1]" />

        <div className="am-apw-report-grid relative z-[1]" dir={dir}>
          {/* Definition (TA2-APW-01-01…07) */}
          <div className="min-h-0 min-w-0">
            <DashboardCard title={tap(locale, "apw.r.definition")} icon={<ShieldCheck className="size-3.5" aria-hidden />} headerTone="tab" className="h-auto" bodyClassName="grid gap-x-4 p-3.5 pt-1.5 sm:grid-cols-2">
              <InfoRow icon={Workflow} label={tap(locale, "apw.f.operation")} value={opLabel(locale, rule.operationType)} />
              <InfoRow icon={Gauge} label={tap(locale, "apw.f.threshold")} value={<span dir="ltr">{ruleThresholdLabel(locale, rule)}</span>} />
              <InfoRow icon={UserRoundCheck} label={tap(locale, "apw.f.role")} value={roleName(locale, rule)} />
              <InfoRow icon={ListChecks} label={tap(locale, "apw.f.sequence")} value={`#${rule.sequence}`} />
              <InfoRow icon={CalendarDays} label={tap(locale, "apw.f.effective")} value={formatIsoDate(rule.effectiveDate, locale)} />
              <InfoRow
                icon={Info}
                label={tap(locale, "apw.r.gate")}
                value={
                  <span className={meta.gateWired ? "text-[var(--am-success-600)]" : "text-[var(--am-text-secondary)]"}>
                    {tap(locale, meta.gateWired ? "apw.gate.wired" : "apw.gate.manual")}
                  </span>
                }
              />
              <InfoRow icon={NotebookPen} label={tap(locale, "apw.f.condition")} value={rule.conditionNote} />
              <InfoRow
                icon={CalendarDays}
                label={`${tap(locale, "apw.r.created")} / ${tap(locale, "apw.r.updated")}`}
                value={
                  <span className="text-[12px]">
                    {formatDateTime(rule.createdAt, locale)}
                    <span className="block text-[var(--am-text-secondary)]">{formatDateTime(rule.updatedAt, locale)}</span>
                  </span>
                }
              />
            </DashboardCard>
          </div>

          {/* Operation chain */}
          <div className="min-h-0 min-w-0">
            <DashboardCard
              title={tap(locale, "apw.r.chain")}
              icon={<Workflow className="size-3.5" aria-hidden />}
              headerTone="tab"
              className="h-auto"
              bodyClassName="flex flex-col gap-2 p-3.5"
              action={<span className="hidden text-[11px] font-semibold text-[var(--am-text-secondary)] sm:inline">{tap(locale, "apw.r.chainHint")}</span>}
            >
              <ol className="flex flex-col gap-2">
                {chain.map((r) => {
                  const self = r.id === rule.id;
                  return (
                    <li key={r.id}>
                      <Link
                        href={approvalRuleDetailsHref(r.id)}
                        aria-current={self ? "page" : undefined}
                        className={cn(
                          "am-focus-ring flex items-center justify-between gap-3 rounded-[10px] border px-3 py-2.5 am-transition-colors",
                          self
                            ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]"
                            : "border-[var(--am-border-default)] hover:border-[var(--am-blue-700)]",
                          r.status === "inactive" && "opacity-60",
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold", self ? "bg-[var(--am-blue-700)] text-white" : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]")}>
                            {r.sequence}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                              {r.code}
                              {self ? <span className="ms-1.5 text-[10.5px] font-semibold text-[var(--am-blue-700)]">({tap(locale, "apw.r.this")})</span> : null}
                            </span>
                            <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                              {roleName(locale, r)} · <span dir="ltr">{ruleThresholdLabel(locale, r)}</span>
                            </span>
                          </span>
                        </span>
                        <StatusBadge
                          label={tap(locale, r.status === "active" ? "apw.rules.active" : "apw.rules.inactive")}
                          tone={r.status === "active" ? "approved" : "inventory"}
                          className="shrink-0"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </DashboardCard>
          </div>
        </div>

        {/* Requests under this rule */}
        <div className="relative z-[1]" dir={dir}>
          <DashboardCard
            title={tap(locale, "apw.r.requests")}
            icon={<ListChecks className="size-[18px]" aria-hidden />}
            headerTone="plain"
            className="h-auto"
            bodyClassName="flex flex-col p-0"
          >
            {linked.length === 0 ? (
              <EmptyState icon={ListChecks} label={tap(locale, "apw.r.noRequests")} />
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="am-table w-full min-w-[760px] text-[12.5px]">
                    <thead className={THEAD}>
                      <tr>
                        <th className={TH}>{tap(locale, "apw.table.request")}</th>
                        <th className={TH}>{tap(locale, "apw.table.transaction")}</th>
                        <th className={TH}>{tap(locale, "apw.table.values")}</th>
                        <th className={TH}>{tap(locale, "apw.table.requester")}</th>
                        <th className={TH}>{tap(locale, "apw.table.submitted")}</th>
                        <th className={TH}>{tap(locale, "apw.table.status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {linked.map((r) => (
                        <RecordTableRow key={r.id}>
                          <td className="relative px-3 py-2.5">
                            <StretchedRecordLink href={approvalRequestDetailsHref(r.id)} label={requestCode(r.id)}>
                              <span className="font-bold text-[var(--am-text-primary)]" dir="ltr">
                                {requestCode(r.id)}
                              </span>
                            </StretchedRecordLink>
                          </td>
                          <td className="px-3 py-2.5 font-semibold" dir="ltr">
                            {transactionRef(r)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5" dir="ltr">
                            <span className="text-[var(--am-text-secondary)]">{r.originalValue}</span>
                            <span className="mx-1 text-[var(--am-text-muted)]">→</span>
                            <span className="font-bold">{r.proposedValue}</span>
                          </td>
                          <td className="px-3 py-2.5">{personName(locale, r.requesterNameEn, r.requesterNameAr)}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-[var(--am-text-secondary)]">{formatDateTime(r.requestedAt, locale)}</td>
                          <td className="px-3 py-2.5">
                            <ApprovalStatusBadge status={r.status} />
                          </td>
                        </RecordTableRow>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
                  {linked.map((r) => (
                    <li key={r.id}>
                      <RecordCardLink href={approvalRequestDetailsHref(r.id)} label={requestCode(r.id)} className="px-3.5 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[var(--am-text-primary)]" dir="ltr">
                            {requestCode(r.id)} · {transactionRef(r)}
                          </span>
                          <ApprovalStatusBadge status={r.status} />
                        </div>
                        <p className="mt-1 text-[12px]" dir="ltr">
                          {r.originalValue} → <span className="font-bold">{r.proposedValue}</span>
                        </p>
                      </RecordCardLink>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </DashboardCard>
        </div>
      </div>

      <ApprovalDialogs state={dialog} onClose={() => setDialog(null)} onRuleDeleted={() => router.push("/approvals")} />
    </PageFrame>
  );
}

export function ApprovalRuleDetails({ ruleId }: { ruleId: string }) {
  return (
    <ToastProvider>
      <RuleDetailsInner ruleId={ruleId} />
    </ToastProvider>
  );
}
