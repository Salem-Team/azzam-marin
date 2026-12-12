"use client";

"use no memo";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  BellOff,
  BellRing,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  Database,
  Layers,
  NotebookPen,
  Pencil,
  Power,
  Siren,
  Target,
  Trash2,
  TriangleAlert,
  Users,
  Workflow,
  XCircle,
} from "lucide-react";

import { InfoRow } from "@/components/alerts/alert-details";
import { AlertDialogs, type AlertDialogState } from "@/components/alerts/alert-dialogs";
import { AlertRowsTable } from "@/components/alerts/alerts-overview";
import {
  AlertsHonestyNote,
  SEVERITY_COLOR,
  TYPE_ICON,
  audienceLabel,
  roleLabel,
  ruleName,
  severityLabel,
  statusLabel,
  typeLabel,
} from "@/components/alerts/alerts-shared";
import { EmptyState, SegmentedTabs } from "@/components/approvals/approvals-shared";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { alertRuleErrorMessage, tsa, type SmartAlertsKey } from "@/i18n/smart-alerts";
import { setAlertRuleStatus, useAlertRules, useAlertRulesHydrated } from "@/lib/alert-rules-store";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime } from "@/lib/format";
import { refreshSmartAlerts, useSmartAlertsSnapshot } from "@/lib/smart-alerts";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { SmartAlertRuleRecord, SmartAlertSeverity, SmartAlertStatus } from "@/types/smart-alert";

type Step = { severity: SmartAlertSeverity; text: string };

/** Plain-language ladder of when the rule raises each severity. */
function ruleSteps(locale: Locale, r: SmartAlertRuleRecord): Step[] {
  const ar = locale === "ar";
  const d = (n: number) => `${formatCount(n, locale)} ${tsa(locale, n === 1 ? "san.d.day" : "san.d.days")}`;
  const crit: Step[] =
    r.criticalDays != null
      ? [{ severity: "critical", text: ar ? `متأخر ${d(r.criticalDays)} أو أكثر` : `${d(r.criticalDays)} or more overdue` }]
      : [];
  switch (r.type) {
    case "low_stock":
      return r.stockMode === "out_only"
        ? [{ severity: "critical", text: ar ? "المخزون المتوفر = صفر" : "On hand reaches zero" }]
        : [
            { severity: "warning", text: ar ? "المتوفر أقل من الحد الأدنى للصنف" : "On hand below the item minimum" },
            { severity: "critical", text: ar ? "المخزون المتوفر = صفر" : "On hand reaches zero" },
          ];
    case "overdue_ar":
      return [
        {
          severity: "warning",
          text: ar
            ? `بعد ${d(r.graceDays)} من الاستحقاق (تاريخ الفاتورة + ${d(r.creditTermsDays)})`
            : `${d(r.graceDays)} past due (invoice date + ${d(r.creditTermsDays)})`,
        },
        ...crit,
      ];
    case "due_invoice":
      return [
        ...(r.leadDays > 0
          ? [{ severity: "info" as const, text: ar ? `يستحق خلال ${d(r.leadDays)}` : `Due within ${d(r.leadDays)}` }]
          : []),
        { severity: "warning", text: ar ? "تجاوز تاريخ الاستحقاق" : "Past the due date" },
        ...crit,
      ];
    case "cheque_due":
      return [
        { severity: "info", text: ar ? `يستحق خلال ${d(r.leadDays)}` : `Due within ${d(r.leadDays)}` },
        { severity: "warning", text: ar ? "تجاوز تاريخ الاستحقاق ولم يُحصّل / يُصرف" : "Past due and not yet collected / cleared" },
        ...crit,
      ];
    case "container_arrival":
      return [
        { severity: "info", text: ar ? `الوصول المتوقع خلال ${d(r.leadDays)}` : `ETA within ${d(r.leadDays)}` },
        ...(r.notifyOnArrival ? [{ severity: "info" as const, text: ar ? "عند تسجيل الوصول الفعلي" : "When the actual arrival is recorded" }] : []),
        { severity: "warning", text: ar ? "تجاوز موعد الوصول المتوقع" : "ETA has passed without arrival" },
        ...crit,
      ];
  }
}

function RuleDetailsInner({ ruleId }: { ruleId: string }) {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const mounted = useClientMounted();
  const hydrated = useAlertRulesHydrated();
  const rules = useAlertRules();
  const snapshot = useSmartAlertsSnapshot();
  const [dialog, setDialog] = useState<AlertDialogState | null>(null);
  const [tab, setTab] = useState<SmartAlertStatus | "all">("all");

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
        <EmptyState icon={Workflow} label={tsa(locale, "san.r.notFound")} />
        <Link href="/alerts" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tsa(locale, "san.r.back")}
        </Link>
      </PageFrame>
    );
  }

  const active = rule.status === "active";
  const now = snapshot.refreshedAt ? new Date(snapshot.refreshedAt).getTime() : 0;
  const all = snapshot.rows.filter((r) => r.ruleId === rule.id);
  const live = all.filter((r) => r.status === "open" || r.status === "acknowledged");
  const count = (s: SmartAlertStatus) => all.filter((r) => r.status === s).length;
  const shown = all.filter((r) => tab === "all" || r.status === tab);
  const TypeIcon = TYPE_ICON[rule.type];
  const steps = ruleSteps(locale, rule);
  const sourceKey = (rule.type === "due_invoice" ? `san.r.src.due_invoice.${rule.scope}` : `san.r.src.${rule.type}`) as SmartAlertsKey;

  function toggle() {
    try {
      setAlertRuleStatus(rule!.id, active ? "inactive" : "active");
      refreshSmartAlerts();
      toast.push(tsa(locale, "san.toast.ruleStatus"));
    } catch (e) {
      toast.push(alertRuleErrorMessage(locale, e));
    }
  }

  const kpis = [
    { id: "open", icon: BellRing, tone: "blue" as const, label: tsa(locale, "san.r.kpi.open"), value: formatCount(count("open"), locale), footer: typeLabel(locale, rule.type, true) },
    { id: "critical", icon: Siren, tone: "red" as const, label: tsa(locale, "san.r.kpi.critical"), value: formatCount(live.filter((r) => r.severity === "critical").length, locale), footer: tsa(locale, "san.kpi.criticalFoot") },
    { id: "warning", icon: TriangleAlert, tone: "orange" as const, label: tsa(locale, "san.r.kpi.warning"), value: formatCount(live.filter((r) => r.severity === "warning").length, locale), footer: tsa(locale, "san.kpi.warningFoot") },
    { id: "ack", icon: CheckCheck, tone: "purple" as const, label: tsa(locale, "san.r.kpi.ack"), value: formatCount(count("acknowledged"), locale), footer: tsa(locale, "san.kpi.ackFoot") },
    { id: "dismissed", icon: XCircle, tone: "purple" as const, label: tsa(locale, "san.r.kpi.dismissed"), value: formatCount(count("dismissed"), locale), footer: statusLabel(locale, "dismissed") },
    { id: "resolved", icon: CheckCircle2, tone: "green" as const, label: tsa(locale, "san.r.kpi.resolved"), value: formatCount(count("resolved"), locale), footer: tsa(locale, "san.kpi.resolvedFoot") },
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
                {tsa(locale, "san.r.back")}
              </Link>
            }
            title={ruleName(locale, rule)}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-bold text-white" dir="ltr">
                  {rule.code}
                </span>
                <span className="text-white/80">{typeLabel(locale, rule.type)}</span>
                {rule.scope !== "all" ? <span className="text-white/80">· {tsa(locale, `san.scope.${rule.scope}` as SmartAlertsKey)}</span> : null}
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                    active ? "bg-emerald-400/20 text-emerald-100" : "bg-white/15 text-white/80",
                  )}
                >
                  <span className={cn("size-1.5 rounded-full", active ? "bg-emerald-300" : "bg-white/60")} aria-hidden />
                  {tsa(locale, active ? "san.rules.active" : "san.rules.inactive")}
                </span>
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <TypeIcon className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog({ kind: "deleteRule", ruleId: rule.id })} aria-label={tsa(locale, "san.act.delete")}>
                  <Trash2 className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tsa(locale, "san.act.delete")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={toggle}>
                  <Power className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tsa(locale, active ? "san.act.deactivate" : "san.act.activate")}</span>
                </button>
                <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setDialog({ kind: "rule", ruleId: rule.id })}>
                  <Pencil className="size-3.5" aria-hidden />
                  <span className="hidden sm:inline">{tsa(locale, "san.act.edit")}</span>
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

        <AlertsHonestyNote className="relative z-[1]" />

        <div className="am-apw-report-grid relative z-[1]" dir={dir}>
          <div className="min-h-0 min-w-0">
            <DashboardCard title={tsa(locale, "san.r.definition")} icon={<Workflow className="size-3.5" aria-hidden />} headerTone="tab" className="h-auto" bodyClassName="grid gap-x-4 p-3.5 pt-1.5 sm:grid-cols-2">
              <InfoRow icon={Layers} label={tsa(locale, "san.f.type")} value={typeLabel(locale, rule.type)} />
              <InfoRow icon={Target} label={tsa(locale, "san.f.scope")} value={tsa(locale, `san.scope.${rule.scope}` as SmartAlertsKey)} />
              <InfoRow
                icon={Users}
                label={tsa(locale, "san.f.roles")}
                value={
                  rule.visibleRoles.length === 0 ? (
                    audienceLabel(locale, rule)
                  ) : (
                    <span className="flex flex-wrap gap-1">
                      {rule.visibleRoles.map((r) => (
                        <span key={r} className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold text-[var(--am-blue-700)]">
                          {roleLabel(locale, r)}
                        </span>
                      ))}
                    </span>
                  )
                }
              />
              <InfoRow icon={Database} label={tsa(locale, "san.r.coverage")} value={tsa(locale, sourceKey)} />
              {rule.minAmount > 0 ? (
                <InfoRow icon={Target} label={tsa(locale, "san.f.minAmount")} value={<span dir="ltr">{formatCount(rule.minAmount, locale)}</span>} />
              ) : null}
              <InfoRow icon={NotebookPen} label={tsa(locale, "san.f.notes")} value={rule.notes} />
              <InfoRow
                icon={CalendarDays}
                label={`${tsa(locale, "san.r.created")} / ${tsa(locale, "san.r.updated")}`}
                value={
                  <span className="text-[12px]">
                    {formatDateTime(rule.createdAt, locale)}
                    <span className="block text-[var(--am-text-secondary)]">{formatDateTime(rule.updatedAt, locale)}</span>
                  </span>
                }
              />
            </DashboardCard>
          </div>

          <div className="min-h-0 min-w-0">
            <DashboardCard title={tsa(locale, "san.r.thresholds")} icon={<TriangleAlert className="size-3.5" aria-hidden />} headerTone="tab" className="h-auto" bodyClassName="flex flex-col gap-2 p-3.5">
              <ol className="flex flex-col gap-2">
                {steps.map((s, i) => (
                  <li
                    key={i}
                    className={cn(
                      "flex items-center gap-3 rounded-[10px] border border-[var(--am-border-default)] px-3 py-2.5",
                      !active && "opacity-60",
                    )}
                    style={{ borderInlineStartWidth: 4, borderInlineStartColor: SEVERITY_COLOR[s.severity] }}
                  >
                    <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--am-surface-page)] text-[11px] font-extrabold text-[var(--am-text-secondary)]">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1 text-[12.5px] font-semibold text-[var(--am-text-primary)]">{s.text}</span>
                    <span className="shrink-0 text-[11px] font-bold" style={{ color: SEVERITY_COLOR[s.severity] }}>
                      {severityLabel(locale, s.severity)}
                    </span>
                  </li>
                ))}
              </ol>
              {!active ? (
                <p className="flex items-center gap-1.5 rounded-[9px] bg-[var(--am-surface-page)] px-3 py-2 text-[12px] text-[var(--am-text-secondary)]">
                  <BellOff className="size-3.5 shrink-0" aria-hidden />
                  {tsa(locale, "san.f.previewInactive")}
                </p>
              ) : null}
            </DashboardCard>
          </div>
        </div>

        <div className="relative z-[1]" dir={dir}>
          <DashboardCard title={tsa(locale, "san.r.alerts")} icon={<BellRing className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto" bodyClassName="flex flex-col p-0">
            <div className="border-b border-[var(--am-border-default)] px-3 py-2">
              <SegmentedTabs
                value={tab}
                onChange={setTab}
                label={tsa(locale, "san.table.status")}
                options={(["all", "open", "acknowledged", "dismissed", "resolved"] as const).map((t) => ({
                  id: t,
                  label: statusLabel(locale, t),
                  count: t === "all" ? undefined : count(t),
                }))}
              />
            </div>
            {shown.length === 0 ? (
              <EmptyState icon={CheckCircle2} label={tsa(locale, "san.r.noAlerts")} />
            ) : (
              <AlertRowsTable rows={shown} onAction={setDialog} now={now} showRule={false} />
            )}
          </DashboardCard>
        </div>
      </div>

      <AlertDialogs state={dialog} onClose={() => setDialog(null)} onRuleDeleted={() => router.push("/alerts")} />
    </PageFrame>
  );
}

export function AlertRuleDetails({ ruleId }: { ruleId: string }) {
  return (
    <ToastProvider>
      <RuleDetailsInner ruleId={ruleId} />
    </ToastProvider>
  );
}
