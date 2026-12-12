"use client";

"use no memo";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  AlarmClock,
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  CircleAlert,
  CircleDot,
  CornerUpLeft,
  FileText,
  Gauge,
  GitCompareArrows,
  History,
  Info,
  Layers,
  MessageSquareText,
  ShieldCheck,
  Target,
  UserRound,
  UserRoundCheck,
  Workflow,
  XCircle,
} from "lucide-react";

import {
  ApprovalDialogs,
  DECISION_ICONS,
  type ApprovalDecisionKind,
  type ApprovalDialogState,
} from "@/components/approvals/approval-dialogs";
import {
  ApprovalStatusBadge,
  EmptyState,
  formatDuration,
  formatOpValue,
  HonestyNote,
  opLabel,
  personName,
  relatedTransactionHref,
  requestCode,
  roleName,
  ruleThresholdLabel,
  statusLabel,
  transactionRef,
} from "@/components/approvals/approvals-shared";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { ToastProvider } from "@/components/ui/toast";
import { tap, type ApprovalsKey } from "@/i18n/approvals";
import {
  APPROVAL_OPERATION_META,
  approvalActionsFor,
  currentApprovalStep,
  decisionHours,
  thresholdExcessPct,
  useApprovalRequests,
  useApprovalRules,
  useApprovalsHydrated,
  waitingHours,
} from "@/lib/approvals-store";
import { cn } from "@/lib/cn";
import { formatDateTime, formatShare } from "@/lib/format";
import { approvalRuleDetailsHref } from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { ApprovalEventKind, ApprovalStepStatus } from "@/types/approval-workflow";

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

const STEP_STYLE: Record<ApprovalStepStatus, { icon: typeof Circle; ring: string }> = {
  waiting: { icon: Circle, ring: "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]" },
  pending: {
    icon: CircleDot,
    ring: "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)] ring-2 ring-[color-mix(in_srgb,var(--am-warning-600)_35%,transparent)]",
  },
  approved: { icon: CheckCircle2, ring: "bg-[color-mix(in_srgb,var(--am-success-600)_16%,var(--am-surface-raised))] text-[var(--am-success-600)]" },
  rejected: { icon: XCircle, ring: "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]" },
  returned: { icon: CornerUpLeft, ring: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" },
};

const EVENT_TONE: Record<ApprovalEventKind, string> = {
  created_draft: "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
  submitted: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
  step_approved: "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  approved: "bg-[color-mix(in_srgb,var(--am-success-600)_16%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  rejected: "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
  returned: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
  resubmitted: "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
  cancelled: "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]",
  superseded: "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]",
};

const EVENT_ICON: Record<ApprovalEventKind, typeof Circle> = {
  created_draft: FileText,
  submitted: ShieldCheck,
  step_approved: CheckCircle2,
  approved: CheckCircle2,
  rejected: XCircle,
  returned: CornerUpLeft,
  resubmitted: History,
  cancelled: XCircle,
  superseded: Layers,
};

function RequestDetailsInner({ requestId }: { requestId: string }) {
  const { locale, dir } = useLocale();
  const mounted = useClientMounted();
  const hydrated = useApprovalsHydrated();
  const requests = useApprovalRequests();
  const rules = useApprovalRules();
  const [dialog, setDialog] = useState<ApprovalDialogState | null>(null);

  if (!mounted || !hydrated) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
      </PageFrame>
    );
  }

  const req = requests.find((r) => r.id === requestId);
  if (!req) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={ShieldCheck} label={tap(locale, "apw.d.notFound")} />
        <Link href="/approvals" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tap(locale, "apw.d.back")}
        </Link>
      </PageFrame>
    );
  }

  const meta = APPROVAL_OPERATION_META[req.operationType];
  const steps = req.steps ?? [];
  const step = currentApprovalStep(req);
  const doneSteps = steps.filter((s) => s.status === "approved").length;
  const excess = thresholdExcessPct(req);
  const wait = waitingHours(req);
  const decided = decisionHours(req);
  const rule = rules.find((r) => r.id === (step?.ruleId ?? req.ruleId)) ?? rules.find((r) => r.id === req.ruleId);
  const txHref = relatedTransactionHref(req);
  const actions = approvalActionsFor(req.status);
  const history = [...(req.history ?? [])].reverse();
  const selfApproved = Boolean(req.approverUserId && req.approverUserId === req.requesterUserId);

  const actionOrder: ApprovalDecisionKind[] = ["cancel", "return", "reject", "resubmit", "submit", "approve"];
  const primary: ApprovalDecisionKind[] = ["approve", "resubmit", "submit"];
  const actionLabel: Record<ApprovalDecisionKind, ApprovalsKey> = {
    approve: "apw.act.approve",
    reject: "apw.act.reject",
    return: "apw.act.return",
    resubmit: "apw.act.resubmit",
    cancel: "apw.act.cancel",
    submit: "apw.act.submit",
  };

  const kpis = [
    { id: "original", icon: FileText, tone: "blue" as const, label: tap(locale, "apw.d.kpi.original"), value: req.originalValue || "—", footer: transactionRef(req) },
    {
      id: "proposed",
      icon: Target,
      tone: excess != null && excess >= 0 ? ("orange" as const) : ("green" as const),
      label: tap(locale, "apw.d.kpi.proposed"),
      value: req.proposedValue || "—",
      footer: excess != null ? `${excess >= 0 ? "+" : ""}${formatShare(excess, locale)} ${tap(locale, "apw.d.kpi.excess")}` : opLabel(locale, req.operationType),
    },
    {
      id: "threshold",
      icon: Gauge,
      tone: "purple" as const,
      label: tap(locale, "apw.d.kpi.threshold"),
      value: formatOpValue(locale, req.operationType, req.thresholdNumeric),
      footer: tap(locale, meta.gateWired ? "apw.gate.wired" : "apw.gate.manual"),
    },
    {
      id: "step",
      icon: Workflow,
      tone: "blue" as const,
      label: tap(locale, "apw.d.kpi.step"),
      value: `${doneSteps} / ${steps.length}`,
      footer: step ? `${tap(locale, "apw.d.kpi.stepFoot")}: ${roleName(locale, step)}` : statusLabel(locale, req.status),
    },
    {
      id: "time",
      icon: AlarmClock,
      tone: wait != null && wait > 48 ? ("red" as const) : ("orange" as const),
      label: tap(locale, wait != null ? "apw.d.kpi.waiting" : "apw.d.kpi.decision"),
      value: formatDuration(locale, wait ?? decided),
      footer: formatDateTime(req.requestedAt, locale),
    },
    {
      id: "role",
      icon: UserRoundCheck,
      tone: "green" as const,
      label: tap(locale, "apw.d.kpi.role"),
      value: step ? roleName(locale, step) : steps[steps.length - 1] ? roleName(locale, steps[steps.length - 1]!) : "—",
      footer: `${tap(locale, "apw.d.kpi.roleFoot")}: ${rule?.code ?? step?.ruleCode ?? "—"}`,
    },
  ];

  const originalN = Number.parseFloat((req.originalValue ?? "").replace(/,/g, ""));
  const changePct =
    Number.isFinite(originalN) && originalN !== 0 && req.proposedNumeric != null
      ? ((req.proposedNumeric - originalN) / Math.abs(originalN)) * 100
      : null;
  const proposedN = req.proposedNumeric;
  const thresholdN = req.thresholdNumeric;
  const scale = Math.max(1, Math.abs(proposedN ?? 0), Math.abs(thresholdN ?? 0));

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link href="/approvals" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tap(locale, "apw.d.back")}
              </Link>
            }
            title={opLabel(locale, req.operationType)}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span dir="ltr" className="font-bold text-white">
                  {requestCode(req.id)}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      req.status === "approved"
                        ? "bg-emerald-300"
                        : req.status === "rejected"
                          ? "bg-red-300"
                          : req.status === "cancelled"
                            ? "bg-white/60"
                            : "bg-amber-300",
                    )}
                    aria-hidden
                  />
                  {statusLabel(locale, req.status)}
                </span>
                <span className="text-white/75" dir="ltr">
                  {transactionRef(req)}
                </span>
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <ShieldCheck className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                {txHref ? (
                  <Link href={txHref} className={BANNER_GHOST_BUTTON_CLASS}>
                    <ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden />
                    <span className="hidden md:inline">{tap(locale, "apw.d.openTransaction")}</span>
                  </Link>
                ) : null}
                {actionOrder
                  .filter((a) => actions.includes(a))
                  .map((a) => {
                    const Icon = DECISION_ICONS[a];
                    return (
                      <button
                        key={a}
                        type="button"
                        className={primary.includes(a) ? BANNER_BUTTON_CLASS : BANNER_GHOST_BUTTON_CLASS}
                        onClick={() => setDialog({ kind: a, requestId: req.id })}
                        aria-label={tap(locale, actionLabel[a])}
                      >
                        <Icon className="size-3.5" aria-hidden />
                        <span className={primary.includes(a) ? "hidden sm:inline" : "hidden md:inline"}>{tap(locale, actionLabel[a])}</span>
                      </button>
                    );
                  })}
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

        <div className="am-ptr-mid-grid relative z-[1]" dir={dir}>
          {/* Request record (TA2-APW-03) */}
          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <DashboardCard title={tap(locale, "apw.d.info")} icon={<Info className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="p-3.5 pt-1.5">
              <div className="divide-y divide-[var(--am-border-default)]">
                <InfoRow icon={UserRound} label={tap(locale, "apw.d.requester")} value={personName(locale, req.requesterNameEn, req.requesterNameAr)} />
                <InfoRow icon={CalendarClock} label={tap(locale, "apw.d.requestedAt")} value={formatDateTime(req.requestedAt, locale)} />
                <InfoRow
                  icon={FileText}
                  label={tap(locale, "apw.d.transaction")}
                  value={
                    txHref ? (
                      <Link href={txHref} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline" dir="ltr">
                        {transactionRef(req)}
                      </Link>
                    ) : (
                      <span dir="ltr">{transactionRef(req)}</span>
                    )
                  }
                />
                <InfoRow icon={MessageSquareText} label={tap(locale, "apw.d.reason")} value={req.reason} />
                {req.decisionAt ? (
                  <InfoRow
                    icon={UserRoundCheck}
                    label={tap(locale, "apw.d.approver")}
                    value={
                      <>
                        {personName(locale, req.approverNameEn, req.approverNameAr)}
                        <span className="block text-[11.5px] font-medium text-[var(--am-text-secondary)]">{formatDateTime(req.decisionAt, locale)}</span>
                      </>
                    }
                  />
                ) : null}
                {req.rejectionReason ? <InfoRow icon={XCircle} label={tap(locale, "apw.d.rejection")} value={req.rejectionReason} /> : null}
                {req.returnComment && (req.status === "returned_for_modification" || req.status === "resubmitted") ? (
                  <InfoRow icon={CornerUpLeft} label={tap(locale, "apw.d.returnNote")} value={req.returnComment} />
                ) : null}
              </div>
              {selfApproved ? (
                <p className="mt-2 flex items-start gap-1.5 text-[11px] text-[var(--am-text-muted)]">
                  <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
                  {tap(locale, "apw.d.selfApproved")}
                </p>
              ) : null}
            </DashboardCard>
          </div>

          {/* Value comparison */}
          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <DashboardCard title={tap(locale, "apw.d.values")} icon={<GitCompareArrows className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="flex flex-col gap-3 p-3.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="min-w-0 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3">
                  <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{tap(locale, "apw.f.original")}</p>
                  <p className="mt-1 truncate text-[16px] font-extrabold text-[var(--am-text-primary)]" dir="ltr">
                    {req.originalValue || "—"}
                  </p>
                </div>
                <div className="min-w-0 rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] p-3">
                  <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{tap(locale, "apw.f.proposed")}</p>
                  <p className="mt-1 truncate text-[16px] font-extrabold text-[var(--am-blue-700)]" dir="ltr">
                    {req.proposedValue || "—"}
                  </p>
                </div>
              </div>
              {proposedN != null && thresholdN != null ? (
                <div className="flex flex-col gap-2">
                  {(
                    [
                      ["apw.d.kpi.threshold", thresholdN, "var(--am-chart-muted)"],
                      ["apw.d.kpi.proposed", proposedN, excess != null && excess >= 0 ? "var(--am-warning-600)" : "var(--am-success-600)"],
                    ] as const
                  ).map(([key, value, color]) => (
                    <div key={key}>
                      <div className="flex items-baseline justify-between gap-2 text-[12px]">
                        <span className="font-medium text-[var(--am-text-secondary)]">{tap(locale, key)}</span>
                        <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {formatOpValue(locale, req.operationType, value)}
                        </span>
                      </div>
                      <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                        <span className="block h-full rounded-full" style={{ width: `${Math.min((Math.abs(value) / scale) * 100, 100)}%`, background: color }} />
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="mt-auto flex items-center justify-between gap-2 rounded-[10px] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] px-3 py-2.5">
                <span className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{tap(locale, "apw.d.change")}</span>
                <span
                  className={cn(
                    "text-[15px] font-extrabold tabular-nums",
                    changePct != null && changePct < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-blue-700)]",
                  )}
                  dir="ltr"
                >
                  {changePct != null ? `${changePct >= 0 ? "+" : ""}${formatShare(changePct, locale)}` : "—"}
                </span>
              </div>
              <p className="flex items-start gap-1.5 text-[11px] text-[var(--am-text-muted)]">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {tap(locale, meta.gateWired ? "apw.d.gateNote" : "apw.d.manualOnly")}
              </p>
            </DashboardCard>
          </div>

          {/* Approval chain (TA2-APW-01-05) */}
          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <DashboardCard title={tap(locale, "apw.d.chain")} icon={<Workflow className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="flex flex-col p-3.5">
              <ol className="relative flex flex-col gap-0">
                {steps.map((s, i) => {
                  const st = STEP_STYLE[s.status];
                  const Icon = st.icon;
                  const last = i === steps.length - 1;
                  return (
                    <li key={s.sequence} className="relative flex gap-3 pb-4 last:pb-0">
                      {!last ? <span className="absolute start-[15px] top-8 h-[calc(100%-2rem)] w-px bg-[var(--am-border-default)]" aria-hidden /> : null}
                      <span className={cn("relative z-[1] inline-flex size-8 shrink-0 items-center justify-center rounded-full", st.ring)}>
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-x-2">
                          <p className="text-[13px] font-bold text-[var(--am-text-primary)]">{roleName(locale, s)}</p>
                          <span className="text-[11px] font-bold text-[var(--am-text-muted)]">
                            {tap(locale, `apw.d.step.${s.status}` as ApprovalsKey)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--am-text-muted)]">
                          #{s.sequence}
                          {s.ruleCode ? (
                            <>
                              {" · "}
                              {s.ruleId ? (
                                <Link href={approvalRuleDetailsHref(s.ruleId)} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline" dir="ltr">
                                  {s.ruleCode}
                                </Link>
                              ) : (
                                <span dir="ltr">{s.ruleCode}</span>
                              )}
                            </>
                          ) : null}
                        </p>
                        {s.decidedAt ? (
                          <p className="mt-1 text-[11.5px] text-[var(--am-text-secondary)]">
                            {personName(locale, s.deciderNameEn, s.deciderNameAr)} · {formatDateTime(s.decidedAt, locale)}
                          </p>
                        ) : null}
                        {s.comment ? (
                          <p className="mt-1 rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1.5 text-[11.5px] text-[var(--am-text-primary)]">{s.comment}</p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </DashboardCard>
          </div>
        </div>

        <div className="am-ptr-bottom-grid relative z-[1]" dir={dir}>
          {/* History (TA2-APW-03 / 05) */}
          <div className="min-h-0 min-w-0">
            <DashboardCard
              title={tap(locale, "apw.d.timeline")}
              icon={<History className="size-[18px]" aria-hidden />}
              headerTone="plain"
              className="h-auto"
              bodyClassName="flex flex-col p-0"
            >
              <ul className="divide-y divide-[var(--am-border-default)]">
                {history.map((e) => {
                  const Icon = EVENT_ICON[e.kind];
                  return (
                    <li key={e.id} className="flex items-start gap-3 px-3.5 py-3">
                      <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]", EVENT_TONE[e.kind])}>
                        <Icon className="size-[18px]" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                          <p className="text-[13px] font-bold text-[var(--am-text-primary)]">
                            {tap(locale, `apw.d.ev.${e.kind}` as ApprovalsKey)}
                            {e.stepSequence ? <span className="ms-1.5 text-[11px] font-semibold text-[var(--am-text-muted)]">#{e.stepSequence}</span> : null}
                          </p>
                          <span className="text-[11px] tabular-nums text-[var(--am-text-muted)]">{formatDateTime(e.at, locale)}</span>
                        </div>
                        <p className="text-[11.5px] text-[var(--am-text-secondary)]">
                          {personName(locale, e.actorNameEn, e.actorNameAr)}
                          {e.actorRoleEn || e.actorRoleAr ? ` · ${personName(locale, e.actorRoleEn, e.actorRoleAr)}` : ""}
                        </p>
                        {e.proposedValue && (e.kind === "resubmitted" || e.kind === "submitted" || e.kind === "created_draft") ? (
                          <p className="mt-1 text-[11.5px] text-[var(--am-text-secondary)]">
                            {tap(locale, "apw.f.proposed")}: <span className="font-bold text-[var(--am-text-primary)]" dir="ltr">{e.proposedValue}</span>
                          </p>
                        ) : null}
                        {e.comment ? (
                          <p className="mt-1.5 rounded-[8px] bg-[var(--am-surface-page)] px-2.5 py-1.5 text-[12px] text-[var(--am-text-primary)]">{e.comment}</p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </DashboardCard>
          </div>

          {/* Governing rule */}
          <div className="min-h-0 min-w-0">
            <DashboardCard
              title={tap(locale, "apw.d.rule")}
              icon={<ShieldCheck className="size-[18px]" aria-hidden />}
              headerTone="plain"
              className="h-auto"
              bodyClassName="flex flex-col p-3.5"
            >
              {rule ? (
                <Link
                  href={approvalRuleDetailsHref(rule.id)}
                  className="am-focus-ring group flex flex-col gap-2 rounded-[10px] border border-[var(--am-border-default)] p-3 am-transition-colors hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_4%,var(--am-surface-raised))]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[var(--am-text-primary)]" dir="ltr">
                      {rule.code}
                    </span>
                    <ArrowUpRight className="size-4 text-[var(--am-text-muted)] group-hover:text-[var(--am-blue-700)] rtl:-scale-x-100" aria-hidden />
                  </div>
                  <p className="text-[12px] text-[var(--am-text-secondary)]">{opLabel(locale, rule.operationType)}</p>
                  <dl className="grid grid-cols-2 gap-2 text-[11.5px]">
                    <div>
                      <dt className="text-[var(--am-text-muted)]">{tap(locale, "apw.rules.threshold")}</dt>
                      <dd className="font-bold text-[var(--am-text-primary)]" dir="ltr">
                        {ruleThresholdLabel(locale, rule)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--am-text-muted)]">{tap(locale, "apw.rules.role")}</dt>
                      <dd className="font-bold text-[var(--am-text-primary)]">{roleName(locale, rule)}</dd>
                    </div>
                  </dl>
                  {rule.conditionNote ? <p className="text-[11.5px] text-[var(--am-text-secondary)]">{rule.conditionNote}</p> : null}
                </Link>
              ) : (
                <EmptyState icon={ShieldCheck} label={tap(locale, "apw.d.noRule")} />
              )}
              <div className="mt-3 flex items-center justify-between rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2 text-[12px]">
                <span className="text-[var(--am-text-secondary)]">{tap(locale, "apw.table.status")}</span>
                <ApprovalStatusBadge status={req.status} />
              </div>
            </DashboardCard>
          </div>
        </div>
      </div>

      <ApprovalDialogs state={dialog} onClose={() => setDialog(null)} />
    </PageFrame>
  );
}

export function ApprovalRequestDetails({ requestId }: { requestId: string }) {
  return (
    <ToastProvider>
      <RequestDetailsInner requestId={requestId} />
    </ToastProvider>
  );
}
