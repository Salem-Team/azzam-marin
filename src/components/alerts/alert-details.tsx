"use client";

"use no memo";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  ArrowLeft,
  BellOff,
  BellRing,
  CalendarClock,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Gauge,
  Hash,
  History,
  Info,
  Layers,
  RotateCcw,
  Ship,
  Siren,
  TriangleAlert,
  UserRound,
  Wallet,
  Workflow,
  XCircle,
} from "lucide-react";

import { AlertDialogs, type AlertDialogState } from "@/components/alerts/alert-dialogs";
import {
  AlertStatusBadge,
  AlertTypeIcon,
  AlertsHonestyNote,
  SEVERITY_COLOR,
  SeverityBadge,
  TYPE_ICON,
  alertBody,
  alertTitle,
  amountLabel,
  conditionLabel,
  eventLabel,
  formatAge,
  partyName,
  ruleName,
  severityLabel,
  statusLabel,
  typeLabel,
} from "@/components/alerts/alerts-shared";
import { EmptyState } from "@/components/approvals/approvals-shared";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile, type KpiTone } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { RecordCardLink } from "@/components/ui/record-row";
import { ToastProvider } from "@/components/ui/toast";
import { tsa } from "@/i18n/smart-alerts";
import { activityActorDisplayName, activityActorDisplayRole } from "@/lib/activity-actor";
import { useAlertRules } from "@/lib/alert-rules-store";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { alertDetailsHref, alertRuleDetailsHref } from "@/lib/record-routes";
import { useSmartAlertsSnapshot, type SmartAlertFeedRow } from "@/lib/smart-alerts";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { SmartAlertEventAction, SmartAlertRuleRecord, SmartAlertSeverity } from "@/types/smart-alert";

export function InfoRow({ icon: Icon, label, value, ltr }: { icon: typeof Info; label: string; value: ReactNode; ltr?: boolean }) {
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

const SEVERITY_KPI: Record<SmartAlertSeverity, KpiTone> = { critical: "red", warning: "orange", info: "blue" };

const EVENT_ICON: Record<SmartAlertEventAction, typeof Info> = {
  detected: BellRing,
  acknowledged: CheckCheck,
  dismissed: XCircle,
  reopened: RotateCcw,
  resolved: CheckCircle2,
  recurred: Siren,
};

const EVENT_WELL: Record<SmartAlertEventAction, string> = {
  detected: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
  acknowledged: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
  dismissed: "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
  reopened: "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
  resolved: "bg-[color-mix(in_srgb,var(--am-success-600)_16%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  recurred: "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
};

/* ─────────────────────────── condition visual ─────────────────────────── */

function StockGauge({ row }: { row: SmartAlertFeedRow }) {
  const { locale } = useLocale();
  const onHand = Math.max(0, row.facts.onHand ?? 0);
  const min = Math.max(1, row.facts.minStock ?? 1);
  const pct = Math.min(100, (onHand / min) * 100);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{tsa(locale, "san.d.coverage")}</p>
          <p className="text-[26px] font-extrabold leading-none tabular-nums" style={{ color: SEVERITY_COLOR[row.severity] }} dir="ltr">
            {Math.round(pct)}%
          </p>
        </div>
        <div className="text-end">
          <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{tsa(locale, "san.d.shortfall")}</p>
          <p className="text-[18px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
            {formatCount(Math.max(0, min - onHand), locale)}
          </p>
        </div>
      </div>
      <div className="relative h-3 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
        <span className="absolute inset-y-0 start-0 rounded-full" style={{ width: `${Math.max(2, pct)}%`, background: SEVERITY_COLOR[row.severity] }} />
      </div>
      <div className="flex justify-between text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
        <span>
          {tsa(locale, "san.d.onHand")}: <span className="tabular-nums text-[var(--am-text-primary)]">{formatCount(onHand, locale)}</span>
        </span>
        <span>
          {tsa(locale, "san.d.minStock")}: <span className="tabular-nums text-[var(--am-text-primary)]">{formatCount(row.facts.minStock ?? 0, locale)}</span>
        </span>
      </div>
    </div>
  );
}

/** Day scale around the due date / ETA: window → due → critical, with today. */
function DayTrack({ row, rule }: { row: SmartAlertFeedRow; rule: SmartAlertRuleRecord | undefined }) {
  const { locale } = useLocale();
  const today = -(row.facts.daysToDue ?? 0); // days past due (negative = before)
  const lead = rule?.leadDays ?? 0;
  const grace = row.type === "overdue_ar" ? (rule?.graceDays ?? 1) : null;
  const crit = rule?.criticalDays ?? null;
  const lo = Math.min(-lead, today, 0);
  const hi = Math.max(crit ?? 0, today, grace ?? 0, 7);
  // Edge room so centred labels (due date, today) are never clipped.
  const pad = Math.max(3, Math.round((hi - lo) * 0.14));
  const start = lo - pad;
  const end = hi + pad;
  const pos = (d: number) => `${((d - start) / (end - start)) * 100}%`;
  // Time runs with the reading direction (charts reverse the x-axis in Arabic).
  const rtl = locale === "ar";
  const side = rtl ? "right" : "left";
  const far = rtl ? "left" : "right";
  const center = rtl ? "translate-x-1/2" : "-translate-x-1/2";
  const days = (n: number) => `${formatCount(n, locale)} ${tsa(locale, n === 1 ? "san.d.day" : "san.d.days")}`;
  const dueLabel = row.type === "container_arrival" ? tsa(locale, "san.d.eta") : tsa(locale, "san.d.dueDate");
  const marks = [
    lead > 0 && lead / (end - start) > 0.1 ? { d: -lead, label: `−${formatCount(lead, locale)}`, tone: SEVERITY_COLOR.info } : null,
    { d: 0, label: dueLabel, tone: "var(--am-text-primary)" },
    // Marks too close to the due date would overlap its label.
    grace != null && (grace - start) / (end - start) - (0 - start) / (end - start) > 0.1 ? { d: grace, label: `+${formatCount(grace, locale)}`, tone: SEVERITY_COLOR.warning } : null,
    crit != null ? { d: crit, label: `+${formatCount(crit, locale)}`, tone: SEVERITY_COLOR.critical } : null,
  ].filter(Boolean) as { d: number; label: string; tone: string }[];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{tsa(locale, "san.d.kpi.metric")}</p>
          <p className="text-[20px] font-extrabold leading-tight" style={{ color: SEVERITY_COLOR[row.severity] }}>
            {conditionLabel(locale, row)}
          </p>
        </div>
        {row.facts.dueDate || row.facts.eta ? (
          <div className="text-end">
            <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{dueLabel}</p>
            <p className="text-[14px] font-bold text-[var(--am-text-primary)]">{formatIsoDate((row.facts.dueDate ?? row.facts.eta)!, locale)}</p>
          </div>
        ) : null}
      </div>
      <div className="relative mx-2 mt-5 mb-6 h-2.5">
        <div className="absolute inset-0 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
          {lead > 0 ? (
            <span className="absolute inset-y-0 opacity-50" style={{ [side]: pos(-lead), width: `calc(${pos(0)} - ${pos(-lead)})`, background: SEVERITY_COLOR.info }} />
          ) : null}
          <span
            className="absolute inset-y-0 opacity-60"
            style={{ [side]: pos(grace ?? 0), width: `calc(${pos(crit ?? end)} - ${pos(grace ?? 0)})`, background: SEVERITY_COLOR.warning }}
          />
          {crit != null ? <span className="absolute inset-y-0 opacity-70" style={{ [side]: pos(crit), [far]: 0, background: SEVERITY_COLOR.critical }} /> : null}
        </div>
        {marks.map((m) => (
          <span key={`${m.d}-${m.label}`} className={cn("absolute top-full mt-1 whitespace-nowrap text-center text-[10.5px] font-semibold", center)} style={{ [side]: pos(m.d), color: m.tone }}>
            <span className="mx-auto mb-0.5 block h-1.5 w-px" style={{ background: m.tone }} aria-hidden />
            {m.label}
          </span>
        ))}
        <span className={cn("absolute bottom-full mb-1 whitespace-nowrap rounded-full bg-[var(--am-navy-800)] px-1.5 py-0.5 text-[10px] font-bold text-white", center)} style={{ [side]: pos(today) }}>
          {tsa(locale, "san.d.today")}
        </span>
        <span
          className={cn("absolute top-1/2 size-4 -translate-y-1/2 rounded-full border-[3px] border-[var(--am-surface-raised)] shadow-[var(--am-shadow-sm)]", center)}
          style={{ [side]: pos(today), background: SEVERITY_COLOR[row.severity] }}
          aria-hidden
        />
      </div>
      <div className="grid grid-cols-2 gap-2 text-[11.5px]">
        <div className="rounded-[9px] bg-[var(--am-surface-page)] px-2.5 py-1.5">
          <p className="text-[var(--am-text-muted)]">{tsa(locale, "san.d.window")}</p>
          <p className="font-bold text-[var(--am-text-primary)]">
            {lead > 0 ? days(lead) : grace ? `+${days(grace)}` : "—"}
          </p>
        </div>
        <div className="rounded-[9px] bg-[var(--am-surface-page)] px-2.5 py-1.5">
          <p className="text-[var(--am-text-muted)]">{tsa(locale, "san.d.critical")}</p>
          <p className="font-bold text-[var(--am-text-primary)]">
            {crit != null ? `+${days(crit)}` : tsa(locale, "san.d.never")}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Short KPI value — full wording goes in the footer (no silent truncation). */
function compactMetric(locale: Locale, row: SmartAlertFeedRow) {
  if (row.type === "low_stock") return `${formatCount(row.facts.onHand ?? 0, locale)} / ${formatCount(row.facts.minStock ?? 0, locale)}`;
  if (row.facts.arrivedAt) return formatIsoDate(row.facts.arrivedAt, locale);
  const d = row.facts.daysToDue ?? 0;
  return `${d < 0 ? "−" : d > 0 ? "+" : ""}${formatCount(Math.abs(d), locale)} ${tsa(locale, "san.dur.d")}`;
}

function actorLine(locale: Locale, e: SmartAlertFeedRow["history"][number]) {
  if (!e.actor) return tsa(locale, "san.activity.system");
  return `${activityActorDisplayName(locale, e.actor)} · ${activityActorDisplayRole(locale, e.actor)}`;
}

/* ─────────────────────────── page ─────────────────────────── */

function AlertDetailsInner({ alertKey }: { alertKey: string }) {
  const { locale, dir } = useLocale();
  const mounted = useClientMounted();
  const snapshot = useSmartAlertsSnapshot();
  const rules = useAlertRules();
  const [dialog, setDialog] = useState<AlertDialogState | null>(null);

  if (!mounted || !snapshot.refreshedAt) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
        <div className="am-kpi-grid" data-count="6" data-compact="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-[76px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
          ))}
        </div>
      </PageFrame>
    );
  }

  const row = snapshot.rows.find((r) => r.key === alertKey);
  if (!row) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={BellOff} label={tsa(locale, "san.d.notFound")} />
        <Link href="/alerts" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tsa(locale, "san.d.back")}
        </Link>
      </PageFrame>
    );
  }

  const now = new Date(snapshot.refreshedAt).getTime();
  const rule = row.ruleId ? rules.find((r) => r.id === row.ruleId) : undefined;
  const party = partyName(locale, row);
  const amount = amountLabel(locale, row);
  const label = `${alertTitle(locale, row)} — ${row.facts.entityRef}`;
  const related = snapshot.rows.filter((r) => r.entityId === row.entityId && r.key !== row.key);
  const TypeIcon = TYPE_ICON[row.type];
  const history = [...row.history].reverse();

  const kpis = [
    { id: "sev", icon: row.severity === "critical" ? Siren : row.severity === "warning" ? TriangleAlert : Info, tone: SEVERITY_KPI[row.severity], label: tsa(locale, "san.d.kpi.severity"), value: severityLabel(locale, row.severity), footer: typeLabel(locale, row.type, true) },
    { id: "status", icon: row.status === "resolved" ? CheckCircle2 : row.status === "acknowledged" ? CheckCheck : row.status === "dismissed" ? XCircle : BellRing, tone: (row.status === "resolved" ? "green" : row.status === "open" ? "orange" : "purple") as KpiTone, label: tsa(locale, "san.d.kpi.status"), value: statusLabel(locale, row.status), footer: row.dispositionAt ? formatDateTime(row.dispositionAt, locale) : "—" },
    { id: "metric", icon: Gauge, tone: SEVERITY_KPI[row.severity], label: tsa(locale, "san.d.kpi.metric"), value: compactMetric(locale, row), footer: conditionLabel(locale, row) },
    { id: "age", icon: Clock, tone: "blue" as KpiTone, label: tsa(locale, "san.d.kpi.age"), value: formatAge(locale, row.firstSeenAt, row.resolvedAt ? new Date(row.resolvedAt).getTime() : now), footer: formatDateTime(row.lastSeenAt, locale) },
    { id: "detected", icon: CalendarClock, tone: "purple" as KpiTone, label: tsa(locale, "san.d.kpi.detected"), value: formatIsoDate(row.firstSeenAt.slice(0, 10), locale), footer: formatDateTime(row.firstSeenAt, locale) },
    { id: "rule", icon: Workflow, tone: "blue" as KpiTone, label: tsa(locale, "san.d.kpi.rule"), value: row.ruleCode ?? "—", footer: rule ? ruleName(locale, rule) : "—", href: rule ? alertRuleDetailsHref(rule.id) : undefined },
  ];

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link href="/alerts" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tsa(locale, "san.d.back")}
              </Link>
            }
            title={alertTitle(locale, row)}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-bold text-white" dir="ltr">
                  {row.facts.entityRef}
                </span>
                {party ? <span className="text-white/80">{party}</span> : null}
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                  <span className="size-1.5 rounded-full" style={{ background: SEVERITY_COLOR[row.severity] }} aria-hidden />
                  {severityLabel(locale, row.severity)}
                </span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10.5px] font-bold text-white/85">{statusLabel(locale, row.status)}</span>
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <TypeIcon className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                {row.status === "open" ? (
                  <>
                    <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog({ kind: "dismiss", key: row.key, label })}>
                      <XCircle className="size-3.5" aria-hidden />
                      <span className="hidden md:inline">{tsa(locale, "san.act.dismiss")}</span>
                    </button>
                    <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog({ kind: "ack", key: row.key, label })}>
                      <CheckCheck className="size-3.5" aria-hidden />
                      <span className="hidden md:inline">{tsa(locale, "san.act.ack")}</span>
                    </button>
                  </>
                ) : row.status !== "resolved" ? (
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog({ kind: "reopen", key: row.key, label })}>
                    <RotateCcw className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tsa(locale, "san.act.reopen")}</span>
                  </button>
                ) : null}
                <Link href={row.href} className={BANNER_BUTTON_CLASS}>
                  <ExternalLink className="size-3.5 rtl:-scale-x-100" aria-hidden />
                  <span className="hidden sm:inline">{tsa(locale, "san.act.openRecord")}</span>
                </Link>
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

        {row.status === "resolved" ? (
          <div role="status" className="relative z-[1] flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-success-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-success-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-medium text-[var(--am-text-primary)]">
            <CheckCircle2 className="size-4 shrink-0 text-[var(--am-success-600)]" aria-hidden />
            {tsa(locale, "san.d.resolvedNote")}
            {row.resolvedAt ? <span className="ms-auto text-[11.5px] text-[var(--am-text-secondary)]">{formatDateTime(row.resolvedAt, locale)}</span> : null}
          </div>
        ) : (
          <AlertsHonestyNote className="relative z-[1]" />
        )}

        <div className="am-apw-report-grid relative z-[1]" dir={dir}>
          <div className="min-h-0 min-w-0">
            <DashboardCard title={tsa(locale, "san.d.details")} icon={<FileText className="size-3.5" aria-hidden />} headerTone="tab" className="h-auto" bodyClassName="flex flex-col p-3.5 pt-1.5">
              <p className="mb-1 mt-1.5 rounded-[9px] bg-[var(--am-surface-page)] px-3 py-2 text-[12.5px] text-[var(--am-text-secondary)]">{alertBody(locale, row)}</p>
              <div className="grid gap-x-4 sm:grid-cols-2">
                <InfoRow icon={Layers} label={tsa(locale, "san.d.type")} value={typeLabel(locale, row.type)} />
                <InfoRow
                  icon={Hash}
                  label={tsa(locale, "san.d.entity")}
                  value={
                    <Link href={row.href} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline" dir="ltr">
                      {row.facts.entityRef}
                    </Link>
                  }
                />
                {party ? (
                  <InfoRow
                    icon={UserRound}
                    label={tsa(locale, "san.d.party")}
                    value={
                      row.partyHref ? (
                        <Link href={row.partyHref} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline">
                          {party}
                        </Link>
                      ) : (
                        party
                      )
                    }
                  />
                ) : null}
                {amount ? <InfoRow icon={Wallet} label={tsa(locale, "san.d.amount")} value={<span dir="ltr">{amount}</span>} /> : null}
                {row.facts.dueDate ? <InfoRow icon={CalendarDays} label={tsa(locale, "san.d.dueDate")} value={formatIsoDate(row.facts.dueDate, locale)} /> : null}
                {row.facts.eta ? <InfoRow icon={CalendarDays} label={tsa(locale, "san.d.eta")} value={formatIsoDate(row.facts.eta, locale)} /> : null}
                {row.facts.arrivedAt ? <InfoRow icon={CalendarDays} label={tsa(locale, "san.d.arrived")} value={formatIsoDate(row.facts.arrivedAt, locale)} /> : null}
                {row.facts.containerNumber ? <InfoRow icon={Ship} label={tsa(locale, "san.d.container")} value={row.facts.containerNumber} ltr /> : null}
                <InfoRow icon={CalendarClock} label={tsa(locale, "san.d.firstSeen")} value={formatDateTime(row.firstSeenAt, locale)} />
                <InfoRow icon={Clock} label={tsa(locale, row.resolvedAt ? "san.d.resolvedAt" : "san.d.lastSeen")} value={formatDateTime(row.resolvedAt ?? row.lastSeenAt, locale)} />
                <InfoRow icon={Hash} label={tsa(locale, "san.d.key")} value={<span className="text-[11.5px] font-medium text-[var(--am-text-secondary)]">{row.key}</span>} ltr />
              </div>
            </DashboardCard>
          </div>

          <div className="min-h-0 min-w-0">
            <DashboardCard
              title={tsa(locale, "san.d.condition")}
              icon={<Gauge className="size-3.5" aria-hidden />}
              headerTone="tab"
              className="h-auto"
              bodyClassName="flex flex-col gap-3 p-3.5"
              action={rule ? (
                <Link href={alertRuleDetailsHref(rule.id)} className="am-focus-ring rounded text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline" dir="ltr">
                  {rule.code}
                </Link>
              ) : undefined}
            >
              {row.type === "low_stock" ? <StockGauge row={row} /> : <DayTrack row={row} rule={rule} />}
            </DashboardCard>
          </div>
        </div>

        <div className="am-apw-report-grid relative z-[1]" dir={dir}>
          <div className="min-h-0 min-w-0">
            <DashboardCard title={tsa(locale, "san.d.timeline")} icon={<History className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto" bodyClassName="p-3.5">
              <ol className="relative flex flex-col gap-3.5">
                {history.map((e, i) => {
                  const Icon = EVENT_ICON[e.action];
                  return (
                    <li key={`${e.at}-${e.action}-${i}`} className="relative flex gap-3">
                      {i < history.length - 1 ? <span className="absolute start-[15px] top-8 bottom-[-14px] w-px bg-[var(--am-border-default)]" aria-hidden /> : null}
                      <span className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-full", EVENT_WELL[e.action])} aria-hidden>
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{eventLabel(locale, e.action)}</p>
                        <p className="text-[11.5px] text-[var(--am-text-secondary)]">
                          {actorLine(locale, e)} · {formatDateTime(e.at, locale)}
                        </p>
                        {e.note ? (
                          <p className="mt-1 rounded-[8px] bg-[var(--am-surface-page)] px-2.5 py-1.5 text-[12px] text-[var(--am-text-primary)]">{e.note}</p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </DashboardCard>
          </div>

          <div className="min-h-0 min-w-0">
            <DashboardCard title={tsa(locale, "san.d.related")} icon={<BellRing className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto" bodyClassName="flex flex-col p-0">
              {related.length === 0 ? (
                <EmptyState icon={CheckCircle2} label={tsa(locale, "san.d.relatedEmpty")} />
              ) : (
                <ul className="divide-y divide-[var(--am-border-default)]">
                  {related.map((r) => (
                    <li key={r.key}>
                      <RecordCardLink href={alertDetailsHref(r.key)} label={`${alertTitle(locale, r)} — ${r.facts.entityRef}`} className="px-3.5 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-2.5">
                            <AlertTypeIcon type={r.type} severity={r.severity} size="sm" />
                            <span className="min-w-0">
                              <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{alertTitle(locale, r)}</span>
                              <span className="block truncate text-[11px] text-[var(--am-text-muted)]">{conditionLabel(locale, r)}</span>
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <SeverityBadge severity={r.severity} />
                            <AlertStatusBadge status={r.status} />
                          </span>
                        </div>
                      </RecordCardLink>
                    </li>
                  ))}
                </ul>
              )}
            </DashboardCard>
          </div>
        </div>
      </div>

      <AlertDialogs state={dialog} onClose={() => setDialog(null)} />
    </PageFrame>
  );
}

export function AlertDetails({ alertKey }: { alertKey: string }) {
  return (
    <ToastProvider>
      <AlertDetailsInner alertKey={alertKey} />
    </ToastProvider>
  );
}
