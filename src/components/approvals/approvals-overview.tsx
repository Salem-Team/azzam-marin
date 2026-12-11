"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlarmClock,
  BarChart3,
  CheckCircle2,
  CornerUpLeft,
  FileStack,
  Hourglass,
  Inbox,
  ListChecks,
  PieChart as PieIcon,
  Plus,
  Receipt,
  Search,
  Send,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Table2,
  TrendingUp,
  Workflow,
  XCircle,
  Zap,
} from "lucide-react";

import { ApprovalDialogs, type ApprovalDialogState } from "@/components/approvals/approval-dialogs";
import {
  ApprovalStatusBadge,
  EmptyState,
  formatDuration,
  formatOpValue,
  GROUP_COLORS,
  HonestyNote,
  opLabel,
  personName,
  requestCode,
  roleName,
  ruleThresholdLabel,
  SegmentedTabs,
  statusLabel,
  TH,
  THEAD,
  TOOLTIP_STYLE,
  transactionRef,
} from "@/components/approvals/approvals-shared";
import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tap, type ApprovalsKey } from "@/i18n/approvals";
import {
  APPROVAL_OPERATION_META,
  APPROVAL_OPERATION_TYPES,
  buildApprovalsReport,
  createAnnexExampleRules,
  currentApprovalStep,
  isAwaitingDecision,
  OPEN_REQUEST_STATUSES,
  requestsInPeriod,
  statusGroup,
  thresholdExcessPct,
  useApprovalRequests,
  useApprovalRules,
  useApprovalsHydrated,
  waitingHours,
  type ApprovalStatusGroup,
  type ApprovalsReport,
} from "@/lib/approvals-store";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatDateTime, formatIsoDate, formatShare } from "@/lib/format";
import { approvalRequestDetailsHref, approvalRuleDetailsHref } from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { ApprovalOperationType, ApprovalRequestRecord, ApprovalRuleRecord } from "@/types/approval-workflow";

const NO_RULES: readonly ApprovalRuleRecord[] = [];
const NO_REQUESTS: readonly ApprovalRequestRecord[] = [];

const DONUT_GROUPS: ApprovalStatusGroup[] = ["pending", "approved", "rejected", "returned", "draft", "cancelled"];

function bucketLabel(key: string, bucket: "day" | "month", locale: Locale) {
  if (bucket === "day") return formatIsoDate(key, locale);
  const [y, m] = key.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    year: "2-digit",
  });
}

/* ─────────────────────────── KPI strip ─────────────────────────── */

function KpiRow({ report, openPending, returnedOpen }: { report: ApprovalsReport; openPending: number; returnedOpen: number }) {
  const { locale } = useLocale();
  const tiles = [
    {
      id: "pending",
      icon: Hourglass,
      tone: "orange" as const,
      label: tap(locale, "apw.kpi.pending"),
      value: formatCount(openPending, locale),
      footer: `${tap(locale, "apw.kpi.pendingFoot")}: ${formatDuration(locale, report.oldestPendingHours)}`,
    },
    {
      id: "approved",
      icon: CheckCircle2,
      tone: "green" as const,
      label: tap(locale, "apw.kpi.approved"),
      value: formatCount(report.byGroup.approved, locale),
      footer: `${tap(locale, "apw.kpi.approvedFoot")}: ${report.approvalRate == null ? "—" : formatShare(report.approvalRate, locale)}`,
    },
    {
      id: "rejected",
      icon: XCircle,
      tone: "red" as const,
      label: tap(locale, "apw.kpi.rejected"),
      value: formatCount(report.byGroup.rejected, locale),
      footer: tap(locale, "apw.kpi.rejectedFoot"),
    },
    {
      id: "returned",
      icon: CornerUpLeft,
      tone: "blue" as const,
      label: tap(locale, "apw.kpi.returned"),
      value: formatCount(returnedOpen, locale),
      footer: tap(locale, "apw.kpi.returnedFoot"),
    },
    {
      id: "duration",
      icon: AlarmClock,
      tone: "purple" as const,
      label: tap(locale, "apw.kpi.duration"),
      value: formatDuration(locale, report.avgDecisionHours),
      footer: `${tap(locale, "apw.kpi.durationFoot")}: ${formatDuration(locale, report.medianDecisionHours)}`,
    },
    {
      id: "rules",
      icon: Workflow,
      tone: "blue" as const,
      label: tap(locale, "apw.kpi.rules"),
      value: formatCount(report.activeRules, locale),
      footer: tap(locale, "apw.kpi.rulesFoot"),
    },
  ];
  return (
    <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
      {tiles.map(({ id, ...tile }) => (
        <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
          <KpiTile {...tile} valueTone={tile.tone === "purple" ? "neutral" : tile.tone} />
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────── Status mix ─────────────────────────── */

function StatusMixCard({ report }: { report: ApprovalsReport }) {
  const { locale } = useLocale();
  const slices = DONUT_GROUPS.filter((g) => report.byGroup[g] > 0).map((g) => ({
    id: g,
    name: tap(locale, `apw.group.${g}` as ApprovalsKey),
    value: report.byGroup[g],
    color: GROUP_COLORS[g],
  }));
  return (
    <DashboardCard
      title={tap(locale, "apw.mix.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
    >
      {slices.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
          <svg viewBox="0 0 128 128" className="size-[104px] -rotate-90" aria-hidden>
            <circle cx="64" cy="64" r="42" fill="none" stroke="color-mix(in srgb, var(--am-blue-700) 14%, var(--am-surface-page))" strokeWidth="14" />
          </svg>
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{tap(locale, "apw.mix.empty")}</p>
        </div>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: <span dir="ltr">{formatCount(s.value, locale)}</span>,
          }))}
          centerPrimary={formatCount(report.total, locale)}
          centerSecondary={tap(locale, "apw.mix.center")}
          tooltipFormatter={(value) => formatCount(value, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Trend ─────────────────────────── */

function TrendCard({ report }: { report: ApprovalsReport }) {
  const { locale } = useLocale();
  const data = report.trend.map((p) => ({ ...p, label: bucketLabel(p.key, report.trendBucket, locale) }));
  const empty = data.every((p) => p.submitted + p.approved + p.rejected === 0);
  const legend = [
    { key: "submitted", color: AM_CHART_PALETTE.primary, label: tap(locale, "apw.trend.submitted") },
    { key: "approved", color: AM_CHART_PALETTE.positive, label: tap(locale, "apw.trend.approved") },
    { key: "rejected", color: AM_CHART_PALETTE.negative, label: tap(locale, "apw.trend.rejected") },
  ];
  return (
    <DashboardCard
      title={tap(locale, "apw.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={
        <ul className="hidden items-center gap-3 sm:flex">
          {legend.map((l) => (
            <li key={l.key} className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
              <span className="size-2 rounded-full" style={{ background: l.color }} aria-hidden />
              {l.label}
            </li>
          ))}
        </ul>
      }
    >
      {empty ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[30, 52, 40, 66, 48, 74].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tap(locale, "apw.trend.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={20}
                reversed={locale === "ar"}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={32}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, name) => [
                  formatCount(Number(value), locale),
                  legend.find((l) => l.key === name)?.label ?? String(name),
                ]}
              />
              <Bar dataKey="approved" stackId="d" fill={AM_CHART_PALETTE.positive} radius={[0, 0, 0, 0]} maxBarSize={22} />
              <Bar dataKey="rejected" stackId="d" fill={AM_CHART_PALETTE.negative} radius={[4, 4, 0, 0]} maxBarSize={22} />
              <Line
                type="monotone"
                dataKey="submitted"
                stroke={AM_CHART_PALETTE.primary}
                strokeWidth={2.25}
                dot={{ r: 3, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: AM_CHART_PALETTE.primary }}
                activeDot={{ r: 4.5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Quick actions ─────────────────────────── */

function ActionsCard({
  hasRules,
  onRule,
  onRequest,
  onQueue,
  onSeed,
}: {
  hasRules: boolean;
  onRule: () => void;
  onRequest: () => void;
  onQueue: () => void;
  onSeed: () => void;
}) {
  const { locale } = useLocale();
  const actions: { id: string; label: string; icon: typeof Plus; onClick?: () => void; href?: string; disabled?: boolean }[] = [
    { id: "rule", label: tap(locale, "apw.actions.rule"), icon: ShieldCheck, onClick: onRule },
    { id: "request", label: tap(locale, "apw.actions.request"), icon: Send, onClick: onRequest },
    { id: "queue", label: tap(locale, "apw.actions.queue"), icon: Inbox, onClick: onQueue },
    hasRules
      ? { id: "si", label: tap(locale, "apw.actions.salesInvoices"), icon: Receipt, href: "/sales-invoices" }
      : { id: "seed", label: tap(locale, "apw.actions.examples"), icon: Sparkles, onClick: onSeed },
    { id: "pi", label: tap(locale, "apw.actions.purchaseInvoices"), icon: ShoppingCart, href: "/purchase-invoices" },
    { id: "fy", label: tap(locale, "apw.op.fiscal_year_close"), icon: FileStack, href: "/fiscal-years" },
  ];
  const tileClass = cn(
    "group flex min-h-[78px] min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-1 py-2 text-center outline-none am-transition-colors",
    "shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
    "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
    "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)] disabled:pointer-events-none disabled:opacity-45",
  );
  return (
    <DashboardCard
      title={tap(locale, "apw.actions.title")}
      icon={<Zap className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-2 sm:gap-2.5">
        {actions.map((a) => {
          const Icon = a.icon;
          const content = (
            <>
              <Icon className="size-7 shrink-0 text-[var(--am-blue-700)] am-transition-transform group-hover:scale-[1.06] xl:size-8" aria-hidden />
              <span className="line-clamp-2 max-w-full px-0.5 text-[11px] font-bold leading-tight text-[var(--am-text-primary)] sm:text-[12px]">
                {a.label}
              </span>
            </>
          );
          return a.href ? (
            <Link key={a.id} href={a.href} className={tileClass}>
              {content}
            </Link>
          ) : (
            <button key={a.id} type="button" className={tileClass} onClick={a.onClick} disabled={a.disabled}>
              {content}
            </button>
          );
        })}
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Requests table ─────────────────────────── */

type TableTab = "pending" | "returned" | "approved" | "rejected" | "all";

function StepCell({ r }: { r: ApprovalRequestRecord }) {
  const { locale } = useLocale();
  const steps = r.steps ?? [];
  const step = currentApprovalStep(r);
  const done = steps.filter((s) => s.status === "approved").length;
  return (
    <div className="flex min-w-[110px] flex-col gap-1">
      <div className="flex gap-0.5" aria-hidden>
        {steps.map((s) => (
          <span
            key={s.sequence}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              s.status === "approved"
                ? "bg-[var(--am-success-600)]"
                : s.status === "rejected"
                  ? "bg-[var(--am-danger-600)]"
                  : s.status === "returned"
                    ? "bg-[var(--am-blue-700)]"
                    : s.status === "pending"
                      ? "bg-[var(--am-warning-600)]"
                      : "bg-[var(--am-surface-page)]",
            )}
          />
        ))}
      </div>
      <span className="truncate text-[11px] text-[var(--am-text-secondary)]">
        <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
          {done}/{steps.length}
        </span>
        {step ? ` · ${roleName(locale, step)}` : ""}
      </span>
    </div>
  );
}

function RequestsTableCard({
  requests,
  tab,
  onTab,
  getExportModel,
  onRequest,
  anchorRef,
}: {
  requests: readonly ApprovalRequestRecord[];
  tab: TableTab;
  onTab: (t: TableTab) => void;
  getExportModel: (rows: ApprovalRequestRecord[]) => DocumentExportModel | null;
  onRequest: () => void;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const [op, setOp] = useState<ApprovalOperationType | "all">("all");
  const [now] = useState(() => Date.now());

  const counts = useMemo(() => {
    const c: Record<TableTab, number> = { pending: 0, returned: 0, approved: 0, rejected: 0, all: requests.length };
    for (const r of requests) {
      const g = statusGroup(r.status);
      if (g === "pending" || g === "returned" || g === "approved" || g === "rejected") c[g] += 1;
    }
    return c;
  }, [requests]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests
      .filter((r) => (tab === "all" ? true : statusGroup(r.status) === tab))
      .filter((r) => op === "all" || r.operationType === op)
      .filter((r) =>
        !q
          ? true
          : `${r.id} ${r.entityId} ${r.relatedTransactionId ?? ""} ${r.requesterNameEn} ${r.requesterNameAr} ${r.reason} ${r.proposedValue}`
              .toLowerCase()
              .includes(q),
      )
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  }, [requests, tab, op, query]);

  const header = (
    <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
      <div className="relative min-w-0 basis-full sm:basis-auto">
        <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tap(locale, "apw.table.search")}
          aria-label={tap(locale, "apw.table.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[12rem]"
        />
      </div>
      <select
        value={op}
        onChange={(e) => setOp(e.target.value as ApprovalOperationType | "all")}
        aria-label={tap(locale, "apw.table.operation")}
        className="am-focus-ring h-8 max-w-[11rem] rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 text-[12px]"
      >
        <option value="all">{tap(locale, "apw.table.allOps")}</option>
        {APPROVAL_OPERATION_TYPES.map((o) => (
          <option key={o} value={o}>
            {opLabel(locale, o)}
          </option>
        ))}
      </select>
      <DocumentExportMenu getModel={() => getExportModel(rows)} disabled={rows.length === 0} compact align="end" />
    </div>
  );

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 flex-1 scroll-mt-20 flex-col">
      <DashboardCard
        title={tap(locale, "apw.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0 flex-1"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={header}
      >
        <div className="border-b border-[var(--am-border-default)] px-3 py-2">
          <SegmentedTabs
            value={tab}
            onChange={onTab}
            label={tap(locale, "apw.table.status")}
            options={(["pending", "returned", "approved", "rejected", "all"] as const).map((t) => ({
              id: t,
              label: tap(locale, `apw.group.${t}` as ApprovalsKey),
              count: t === "all" ? undefined : counts[t],
            }))}
          />
        </div>
        {requests.length === 0 ? (
          <EmptyState icon={ListChecks} label={tap(locale, "apw.table.empty")}>
            <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onRequest}>
              <Send className="size-3.5 rtl:-scale-x-100" aria-hidden />
              {tap(locale, "apw.newRequest")}
            </button>
          </EmptyState>
        ) : rows.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tap(locale, "apw.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[900px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tap(locale, "apw.table.request")}</th>
                    <th className={TH}>{tap(locale, "apw.table.transaction")}</th>
                    <th className={TH}>{tap(locale, "apw.table.values")}</th>
                    <th className={TH}>{tap(locale, "apw.table.step")}</th>
                    <th className={TH}>{tap(locale, "apw.table.requester")}</th>
                    <th className={TH}>{tap(locale, "apw.table.status")}</th>
                    <th className={cn(TH, "text-end")}>{tap(locale, "apw.table.age")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const excess = thresholdExcessPct(r);
                    const wait = waitingHours(r, now);
                    return (
                      <RecordTableRow key={r.id}>
                        <td className="relative px-3 py-2.5">
                          <StretchedRecordLink href={approvalRequestDetailsHref(r.id)} label={`${requestCode(r.id)} — ${opLabel(locale, r.operationType)}`}>
                            <span className="flex min-w-0 items-center gap-2.5">
                              <span
                                className={cn(
                                  "inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]",
                                  isAwaitingDecision(r.status)
                                    ? "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
                                    : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
                                )}
                                aria-hidden
                              >
                                <ShieldCheck className="size-4" />
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate font-bold text-[var(--am-text-primary)]">{opLabel(locale, r.operationType)}</span>
                                <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                  {requestCode(r.id)}
                                </span>
                              </span>
                            </span>
                          </StretchedRecordLink>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="block font-semibold text-[var(--am-text-primary)]" dir="ltr">
                            {transactionRef(r)}
                          </span>
                          <span className="block text-[11px] text-[var(--am-text-muted)]">{formatDateTime(r.requestedAt, locale)}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="flex items-center gap-1.5 whitespace-nowrap" dir="ltr">
                            <span className="text-[var(--am-text-secondary)]">{r.originalValue}</span>
                            <span className="text-[var(--am-text-muted)]">→</span>
                            <span className="font-bold text-[var(--am-text-primary)]">{r.proposedValue}</span>
                          </span>
                          {excess != null && excess >= 0 ? (
                            <span className="text-[10.5px] font-bold text-[var(--am-warning-600)]">
                              +{formatShare(excess, locale)} {tap(locale, "apw.exceed.over")}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5">
                          <StepCell r={r} />
                        </td>
                        <td className="px-3 py-2.5 text-[var(--am-text-primary)]">
                          {personName(locale, r.requesterNameEn, r.requesterNameAr)}
                        </td>
                        <td className="px-3 py-2.5">
                          <ApprovalStatusBadge status={r.status} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]">
                          {wait != null ? (
                            <span className={cn("font-bold", wait > 48 ? "text-[var(--am-danger-600)]" : "text-[var(--am-warning-600)]")}>
                              {formatDuration(locale, wait)}
                            </span>
                          ) : (
                            formatIsoDate((r.decisionAt ?? r.updatedAt ?? r.requestedAt).slice(0, 10), locale)
                          )}
                        </td>
                      </RecordTableRow>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {rows.map((r) => (
                <li key={r.id}>
                  <RecordCardLink href={approvalRequestDetailsHref(r.id)} label={`${requestCode(r.id)} — ${opLabel(locale, r.operationType)}`} className="px-3.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{opLabel(locale, r.operationType)}</p>
                        <p className="text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                          {requestCode(r.id)} · {transactionRef(r)}
                        </p>
                      </div>
                      <ApprovalStatusBadge status={r.status} className="shrink-0" />
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[12px]">
                      <span className="truncate" dir="ltr">
                        <span className="text-[var(--am-text-secondary)]">{r.originalValue}</span>
                        <span className="mx-1 text-[var(--am-text-muted)]">→</span>
                        <span className="font-bold text-[var(--am-text-primary)]">{r.proposedValue}</span>
                      </span>
                      <span className="shrink-0 text-[11px] text-[var(--am-text-muted)]">{formatIsoDate(r.requestedAt.slice(0, 10), locale)}</span>
                    </div>
                    <div className="mt-2">
                      <StepCell r={r} />
                    </div>
                  </RecordCardLink>
                </li>
              ))}
            </ul>
          </>
        )}
      </DashboardCard>
    </div>
  );
}

/* ─────────────────────────── Rules card ─────────────────────────── */

function RulesCard({
  rules,
  onAdd,
  onSeed,
}: {
  rules: readonly ApprovalRuleRecord[];
  onAdd: () => void;
  onSeed: () => void;
}) {
  const { locale } = useLocale();
  const today = isoDateString(new Date());
  const sorted = [...rules].sort(
    (a, b) =>
      (a.status === b.status ? 0 : a.status === "active" ? -1 : 1) ||
      a.operationType.localeCompare(b.operationType) ||
      a.sequence - b.sequence,
  );
  return (
    <DashboardCard
      title={tap(locale, "apw.rules.title")}
      icon={<Workflow className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={onAdd}>
          <Plus className="size-3.5" aria-hidden />
          {tap(locale, "apw.newRule")}
        </button>
      }
    >
      {sorted.length === 0 ? (
        <EmptyState icon={Workflow} label={tap(locale, "apw.rules.empty")}>
          <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onSeed}>
            <Sparkles className="size-3.5" aria-hidden />
            {tap(locale, "apw.rules.seed")}
          </button>
        </EmptyState>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {sorted.map((r) => {
            const scheduled = r.effectiveDate > today;
            const meta = APPROVAL_OPERATION_META[r.operationType];
            return (
              <li key={r.id}>
                <RecordCardLink href={approvalRuleDetailsHref(r.id)} label={`${r.code} — ${opLabel(locale, r.operationType)}`} className="px-3.5 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={cn(
                          "inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] text-[12px] font-extrabold",
                          r.status === "active"
                            ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
                            : "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]",
                        )}
                        aria-hidden
                      >
                        {r.sequence}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{opLabel(locale, r.operationType)}</p>
                        <p className="truncate text-[11px] text-[var(--am-text-muted)]">
                          <span dir="ltr">{r.code}</span> · <span dir="ltr">{ruleThresholdLabel(locale, r)}</span>
                        </p>
                      </div>
                    </div>
                    <StatusBadge
                      label={tap(locale, r.status === "inactive" ? "apw.rules.inactive" : scheduled ? "apw.rules.scheduled" : "apw.rules.active")}
                      tone={r.status === "inactive" ? "inventory" : scheduled ? "inTransit" : "approved"}
                      className="shrink-0"
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 ps-[46px] text-[11px]">
                    <span className="font-semibold text-[var(--am-text-secondary)]">{roleName(locale, r)}</span>
                    <span className={cn("font-semibold", meta.gateWired ? "text-[var(--am-success-600)]" : "text-[var(--am-text-muted)]")}>
                      {tap(locale, meta.gateWired ? "apw.gate.wired" : "apw.gate.manual")}
                    </span>
                  </div>
                </RecordCardLink>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Reports ─────────────────────────── */

function DurationByOperationCard({ report }: { report: ApprovalsReport }) {
  const { locale } = useLocale();
  const max = Math.max(1, ...report.byOperation.map((r) => r.total));
  return (
    <DashboardCard
      title={tap(locale, "apw.ops.title")}
      icon={<BarChart3 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {report.byOperation.length === 0 ? (
        <EmptyState icon={BarChart3} label={tap(locale, "apw.ops.empty")} />
      ) : (
        <div className="overflow-x-auto">
          <table className="am-table w-full min-w-[520px] text-[12.5px]">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>{tap(locale, "apw.table.operation")}</th>
                <th className={cn(TH, "min-w-[160px]")}>{tap(locale, "apw.ops.total")}</th>
                <th className={cn(TH, "text-end")}>{tap(locale, "apw.group.approved")}</th>
                <th className={cn(TH, "text-end")}>{tap(locale, "apw.group.rejected")}</th>
                <th className={cn(TH, "text-end")}>{tap(locale, "apw.ops.avg")}</th>
              </tr>
            </thead>
            <tbody>
              {report.byOperation.map((r) => (
                <tr key={r.operationType} className="border-t border-[var(--am-border-default)]">
                  <td className="px-3 py-2.5 font-semibold text-[var(--am-text-primary)]">{opLabel(locale, r.operationType)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-2 min-w-[60px] flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                        <span className="h-full" style={{ width: `${(r.approved / max) * 100}%`, background: AM_CHART_PALETTE.positive }} />
                        <span className="h-full" style={{ width: `${(r.rejected / max) * 100}%`, background: AM_CHART_PALETTE.negative }} />
                        <span className="h-full" style={{ width: `${(r.pending / max) * 100}%`, background: AM_CHART_PALETTE.warning }} />
                      </span>
                      <span className="w-8 shrink-0 text-end font-bold tabular-nums">{formatCount(r.total, locale)}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-success-600)]">{formatCount(r.approved, locale)}</td>
                  <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-danger-600)]">{formatCount(r.rejected, locale)}</td>
                  <td className="px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]">{formatDuration(locale, r.avgHours)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardCard>
  );
}

function ExceedingCard({ report }: { report: ApprovalsReport }) {
  const { locale } = useLocale();
  const list = report.exceeding.slice(0, 8);
  return (
    <DashboardCard
      title={tap(locale, "apw.exceed.title")}
      icon={<AlarmClock className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {list.length === 0 ? (
        <EmptyState icon={CheckCircle2} label={tap(locale, "apw.exceed.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {list.map((r) => {
            const excess = thresholdExcessPct(r) ?? 0;
            return (
              <li key={r.id}>
                <RecordCardLink href={approvalRequestDetailsHref(r.id)} label={`${requestCode(r.id)} — ${transactionRef(r)}`} className="px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                        <span dir="ltr">{transactionRef(r)}</span>
                        <span className="font-medium text-[var(--am-text-muted)]"> · {opLabel(locale, r.operationType)}</span>
                      </p>
                      <p className="text-[11px] text-[var(--am-text-muted)]">
                        <span dir="ltr">{formatOpValue(locale, r.operationType, r.proposedNumeric)}</span>
                        {" ≥ "}
                        <span dir="ltr">{formatOpValue(locale, r.operationType, r.thresholdNumeric)}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-[12.5px] font-extrabold tabular-nums text-[var(--am-warning-600)]" dir="ltr">
                        +{formatShare(excess, locale)}
                      </span>
                      <ApprovalStatusBadge status={r.status} />
                    </div>
                  </div>
                </RecordCardLink>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export function ApprovalsOverview() {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const mounted = useClientMounted();
  const hydrated = useApprovalsHydrated();
  const allRules = useApprovalRules();
  const allRequests = useApprovalRequests();
  const ready = mounted && hydrated;
  const rules = ready ? allRules : NO_RULES;
  const requests = ready ? allRequests : NO_REQUESTS;
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [dialog, setDialog] = useState<ApprovalDialogState | null>(null);
  const [tabChoice, setTab] = useState<TableTab | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const report = useMemo(() => buildApprovalsReport(requests, rules, { from, to }), [requests, rules, from, to]);
  // Open requests always stay visible; decided ones follow the period.
  const tableRequests = useMemo(() => {
    const inPeriod = new Set(requestsInPeriod(requests, { from, to }).map((r) => r.id));
    return requests.filter((r) => OPEN_REQUEST_STATUSES.includes(r.status) || inPeriod.has(r.id));
  }, [requests, from, to]);
  const openPending = requests.filter((r) => isAwaitingDecision(r.status)).length;
  const returnedOpen = requests.filter((r) => r.status === "returned_for_modification").length;
  // Land on the queue when something awaits a decision, otherwise on all requests.
  const tab: TableTab = tabChoice ?? (openPending > 0 ? "pending" : "all");

  function seed() {
    createAnnexExampleRules();
    toast.push(tap(locale, "apw.toast.seeded"));
  }

  function showQueue() {
    setTab("pending");
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function getExportModel(rows: ApprovalRequestRecord[]): DocumentExportModel | null {
    return {
      documentId: `APPROVALS-${to}`,
      title: tap(locale, "apw.table.title"),
      subtitle: `${formatIsoDate(from, locale)} — ${formatIsoDate(to, locale)}`,
      kindLabel: tap(locale, "apw.title"),
      locale,
      meta: [
        { label: tap(locale, "apw.kpi.pending"), value: formatCount(openPending, locale) },
        { label: tap(locale, "apw.kpi.approved"), value: formatCount(report.byGroup.approved, locale) },
        { label: tap(locale, "apw.kpi.rejected"), value: formatCount(report.byGroup.rejected, locale) },
        { label: tap(locale, "apw.kpi.duration"), value: formatDuration(locale, report.avgDecisionHours) },
      ],
      columns: [
        { key: "id", label: tap(locale, "apw.table.request") },
        { key: "op", label: tap(locale, "apw.table.operation") },
        { key: "tx", label: tap(locale, "apw.table.transaction") },
        { key: "original", label: tap(locale, "apw.f.original") },
        { key: "proposed", label: tap(locale, "apw.f.proposed") },
        { key: "requester", label: tap(locale, "apw.table.requester") },
        { key: "requested", label: tap(locale, "apw.table.submitted") },
        { key: "status", label: tap(locale, "apw.table.status") },
        { key: "approver", label: tap(locale, "apw.d.approver") },
        { key: "decided", label: tap(locale, "apw.d.decisionAt") },
        { key: "reason", label: tap(locale, "apw.d.rejection") },
      ],
      rows: rows.map((r) => ({
        cells: {
          id: requestCode(r.id),
          op: opLabel(locale, r.operationType),
          tx: transactionRef(r),
          original: r.originalValue,
          proposed: r.proposedValue,
          requester: personName(locale, r.requesterNameEn, r.requesterNameAr),
          requested: formatDateTime(r.requestedAt, locale),
          status: statusLabel(locale, r.status),
          approver: r.approverNameEn ? personName(locale, r.approverNameEn, r.approverNameAr) : "—",
          decided: r.decisionAt ? formatDateTime(r.decisionAt, locale) : "—",
          reason: r.rejectionReason ?? "",
        },
      })),
      notes: tap(locale, "apw.honesty"),
      fileStem: `approvals-${to}`,
    };
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tap(locale, "apw.title")}
          subtitle={tap(locale, "apw.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <ShieldCheck className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" onClick={() => setDialog({ kind: "rule" })} className={BANNER_GHOST_BUTTON_CLASS}>
                <Workflow className="size-4" aria-hidden />
                <span className="hidden sm:inline">{tap(locale, "apw.newRule")}</span>
              </button>
              <button type="button" onClick={() => setDialog({ kind: "request" })} className={BANNER_BUTTON_CLASS}>
                <Send className="size-4 rtl:-scale-x-100" aria-hidden />
                <span className="hidden sm:inline">{tap(locale, "apw.newRequest")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <KpiRow report={report} openPending={openPending} returnedOpen={returnedOpen} />
        </div>
      </div>

      <HonestyNote className="relative z-[1]" />

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <StatusMixCard report={report} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TrendCard report={report} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ActionsCard
            hasRules={rules.length > 0}
            onRule={() => setDialog({ kind: "rule" })}
            onRequest={() => setDialog({ kind: "request" })}
            onQueue={showQueue}
            onSeed={seed}
          />
        </div>
      </div>

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <RequestsTableCard
            requests={tableRequests}
            tab={tab}
            onTab={setTab}
            getExportModel={getExportModel}
            onRequest={() => setDialog({ kind: "request" })}
            anchorRef={tableRef}
          />
        </div>
        <div className="min-h-0 min-w-0">
          <RulesCard rules={rules} onAdd={() => setDialog({ kind: "rule" })} onSeed={seed} />
        </div>
      </div>

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <DurationByOperationCard report={report} />
        </div>
        <div className="min-h-0 min-w-0">
          <ExceedingCard report={report} />
        </div>
      </div>

      <ApprovalDialogs
        state={dialog}
        onClose={() => setDialog(null)}
        onRequestCreated={(id) => router.push(approvalRequestDetailsHref(id))}
      />
    </div>
  );
}
