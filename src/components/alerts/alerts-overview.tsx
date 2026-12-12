"use client";

"use no memo";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import {
  BellOff,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Container,
  ExternalLink,
  History,
  Layers,
  Mail,
  MessageCircle,
  MessageSquareText,
  MonitorSmartphone,
  PanelTop,
  PieChart as PieIcon,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingCart,
  Siren,
  Sparkles,
  Table2,
  TriangleAlert,
  Boxes,
  Workflow,
  XCircle,
  Zap,
} from "lucide-react";

import { AlertDialogs, type AlertDialogState } from "@/components/alerts/alert-dialogs";
import {
  AlertStatusBadge,
  AlertTypeIcon,
  AlertsHonestyNote,
  BANNER_MARK,
  SEVERITY_COLOR,
  SEVERITY_ORDER,
  SeverityBadge,
  alertTitle,
  amountLabel,
  audienceLabel,
  conditionLabel,
  eventLabel,
  formatAge,
  partyName,
  roleLabel,
  ruleName,
  severityLabel,
  statusLabel,
  typeLabel,
} from "@/components/alerts/alerts-shared";
import { EmptyState, SegmentedTabs, TH, THEAD } from "@/components/approvals/approvals-shared";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { useToast } from "@/components/ui/toast";
import { tsa, type SmartAlertsKey } from "@/i18n/smart-alerts";
import { activityActorDisplayName } from "@/lib/activity-actor";
import {
  SMART_ALERT_ROLES,
  SMART_ALERT_TYPE_FIELDS,
  SMART_ALERT_TYPES,
  activeAlertRule,
  restoreDefaultAlertRules,
  ruleVisibleTo,
  useAlertRules,
  useAlertRulesHydrated,
} from "@/lib/alert-rules-store";
import { cn } from "@/lib/cn";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatDateTime } from "@/lib/format";
import { alertDetailsHref, alertRuleDetailsHref } from "@/lib/record-routes";
import { refreshSmartAlerts, useSmartAlertsSnapshot, type SmartAlertFeedRow } from "@/lib/smart-alerts";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type {
  SmartAlertEvent,
  SmartAlertRoleId,
  SmartAlertRuleRecord,
  SmartAlertSeverity,
  SmartAlertStatus,
  SmartAlertType,
} from "@/types/smart-alert";

const NO_ROWS: readonly SmartAlertFeedRow[] = [];
const NO_RULES: readonly SmartAlertRuleRecord[] = [];
const PAGE_SIZE = 25;

type TableTab = SmartAlertStatus | "all";

/* ─────────────────────────── KPI strip ─────────────────────────── */

function KpiRow({ rows, rules }: { rows: readonly SmartAlertFeedRow[]; rules: readonly SmartAlertRuleRecord[] }) {
  const { locale } = useLocale();
  const open = rows.filter((r) => r.status === "open");
  const live = rows.filter((r) => r.status !== "resolved" && r.status !== "dismissed");
  const activeRules = rules.filter((r) => r.status === "active").length;
  const tiles = [
    { id: "open", icon: BellRing, tone: "blue" as const, label: tsa(locale, "san.kpi.open"), value: formatCount(open.length, locale), footer: tsa(locale, "san.kpi.openFoot") },
    { id: "critical", icon: Siren, tone: "red" as const, label: tsa(locale, "san.kpi.critical"), value: formatCount(live.filter((r) => r.severity === "critical").length, locale), footer: tsa(locale, "san.kpi.criticalFoot") },
    { id: "warning", icon: TriangleAlert, tone: "orange" as const, label: tsa(locale, "san.kpi.warning"), value: formatCount(live.filter((r) => r.severity === "warning").length, locale), footer: tsa(locale, "san.kpi.warningFoot") },
    { id: "ack", icon: CheckCheck, tone: "purple" as const, label: tsa(locale, "san.kpi.ack"), value: formatCount(rows.filter((r) => r.status === "acknowledged").length, locale), footer: tsa(locale, "san.kpi.ackFoot") },
    { id: "resolved", icon: CheckCircle2, tone: "green" as const, label: tsa(locale, "san.kpi.resolved"), value: formatCount(rows.filter((r) => r.status === "resolved").length, locale), footer: tsa(locale, "san.kpi.resolvedFoot") },
    { id: "rules", icon: Workflow, tone: "blue" as const, label: tsa(locale, "san.kpi.rules"), value: formatCount(activeRules, locale), footer: `${tsa(locale, "san.kpi.rulesFoot")} ${formatCount(rules.length, locale)}` },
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

/* ─────────────────────────── Severity mix ─────────────────────────── */

function SeverityMixCard({ rows }: { rows: readonly SmartAlertFeedRow[] }) {
  const { locale } = useLocale();
  const open = rows.filter((r) => r.status === "open");
  const slices = SEVERITY_ORDER.map((s) => ({
    id: s,
    name: severityLabel(locale, s),
    value: open.filter((r) => r.severity === s).length,
    color: SEVERITY_COLOR[s],
  })).filter((s) => s.value > 0);
  return (
    <DashboardCard
      title={tsa(locale, "san.mix.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
    >
      {slices.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
          <span className="inline-flex size-[88px] items-center justify-center rounded-full border-[12px] border-[color-mix(in_srgb,var(--am-success-600)_22%,var(--am-surface-page))] text-[var(--am-success-600)]">
            <CheckCircle2 className="size-7" aria-hidden />
          </span>
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{tsa(locale, "san.mix.empty")}</p>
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
          centerPrimary={formatCount(open.length, locale)}
          centerSecondary={tsa(locale, "san.mix.center")}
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

/* ─────────────────────────── By type ─────────────────────────── */

function ByTypeCard({
  rows,
  rules,
  onFilter,
  onAddRule,
}: {
  rows: readonly SmartAlertFeedRow[];
  rules: readonly SmartAlertRuleRecord[];
  onFilter: (t: SmartAlertType) => void;
  onAddRule: (t: SmartAlertType) => void;
}) {
  const { locale } = useLocale();
  const live = rows.filter((r) => r.status === "open" || r.status === "acknowledged");
  const stats = SMART_ALERT_TYPES.map((t) => {
    const list = live.filter((r) => r.type === t);
    const typeRules = SMART_ALERT_TYPE_FIELDS[t].scopes
      .map((s) => activeAlertRule(t, s, rules))
      .filter((r): r is SmartAlertRuleRecord => Boolean(r));
    return { t, total: list.length, sev: SEVERITY_ORDER.map((s) => ({ s, n: list.filter((r) => r.severity === s).length })), typeRules };
  });
  const max = Math.max(1, ...stats.map((s) => s.total));
  return (
    <DashboardCard
      title={tsa(locale, "san.byType.title")}
      icon={<Layers className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-between gap-1 p-3"
      action={
        <ul className="hidden items-center gap-3 sm:flex">
          {SEVERITY_ORDER.map((s) => (
            <li key={s} className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
              <span className="size-2 rounded-full" style={{ background: SEVERITY_COLOR[s] }} aria-hidden />
              {severityLabel(locale, s)}
            </li>
          ))}
        </ul>
      }
    >
      {stats.map(({ t, total, sev, typeRules }) => (
        <div key={t} className="flex min-w-0 items-center gap-3 rounded-[10px] px-1.5 py-1.5">
          <AlertTypeIcon type={t} severity={sev.find((x) => x.n > 0)?.s ?? "info"} muted={typeRules.length === 0} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onFilter(t)}
                className="am-focus-ring truncate rounded text-start text-[12.5px] font-bold text-[var(--am-text-primary)] hover:text-[var(--am-blue-700)]"
              >
                {typeLabel(locale, t)}
              </button>
              <span className="shrink-0 text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(total, locale)}</span>
            </div>
            <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
              {sev.map(({ s, n }) =>
                n > 0 ? <span key={s} className="h-full" style={{ width: `${(n / max) * 100}%`, background: SEVERITY_COLOR[s] }} /> : null,
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[10.5px] text-[var(--am-text-muted)]">
              {typeRules.length === 0 ? (
                <button type="button" onClick={() => onAddRule(t)} className="am-focus-ring rounded font-semibold text-[var(--am-blue-700)] hover:underline">
                  + {tsa(locale, "san.byType.noRule")}
                </button>
              ) : (
                typeRules.map((r) => (
                  <Link key={r.id} href={alertRuleDetailsHref(r.id)} className="am-focus-ring rounded font-semibold hover:text-[var(--am-blue-700)]" dir="ltr">
                    {r.code}
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      ))}
    </DashboardCard>
  );
}

/* ─────────────────────────── Quick actions ─────────────────────────── */

function ActionsCard({
  criticalOpen,
  missingDefaults,
  onRefresh,
  onRule,
  onAckCritical,
  onRestore,
}: {
  criticalOpen: number;
  missingDefaults: boolean;
  onRefresh: () => void;
  onRule: () => void;
  onAckCritical: () => void;
  onRestore: () => void;
}) {
  const { locale } = useLocale();
  const actions: { id: string; label: string; icon: typeof Plus; onClick?: () => void; href?: string; disabled?: boolean; badge?: number }[] = [
    { id: "refresh", label: tsa(locale, "san.actions.refresh"), icon: RefreshCw, onClick: onRefresh },
    { id: "rule", label: tsa(locale, "san.actions.rule"), icon: Plus, onClick: onRule },
    { id: "ack", label: tsa(locale, "san.actions.ackCritical"), icon: CheckCheck, onClick: onAckCritical, disabled: criticalOpen === 0, badge: criticalOpen },
    missingDefaults
      ? { id: "restore", label: tsa(locale, "san.actions.restore"), icon: Sparkles, onClick: onRestore }
      : { id: "low", label: tsa(locale, "san.actions.lowStock"), icon: Boxes, href: "/low-stock" },
    { id: "pi", label: tsa(locale, "san.actions.invoices"), icon: ShoppingCart, href: "/purchase-invoices" },
    { id: "ship", label: tsa(locale, "san.actions.containers"), icon: Container, href: "/import-shipments" },
  ];
  const tileClass = cn(
    "group relative flex min-h-[78px] min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-1 py-2 text-center outline-none am-transition-colors",
    "shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
    "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
    "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)] disabled:pointer-events-none disabled:opacity-45",
  );
  return (
    <DashboardCard
      title={tsa(locale, "san.actions.title")}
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
              {a.badge ? (
                <span className="absolute end-1.5 top-1.5 min-w-[1.25rem] rounded-full bg-[var(--am-danger-600)] px-1 text-center text-[10px] font-bold tabular-nums text-white">
                  {formatCount(a.badge, locale)}
                </span>
              ) : null}
              <Icon className="size-7 shrink-0 text-[var(--am-blue-700)] am-transition-transform group-hover:scale-[1.06] xl:size-8" aria-hidden />
              <span className="line-clamp-2 max-w-full px-0.5 text-[11px] font-bold leading-tight text-[var(--am-text-primary)] sm:text-[12px]">{a.label}</span>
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

/* ─────────────────────────── Row actions ─────────────────────────── */

export function RowActions({
  row,
  onAction,
  className,
}: {
  row: SmartAlertFeedRow;
  onAction: (s: AlertDialogState) => void;
  className?: string;
}) {
  const { locale } = useLocale();
  const label = `${alertTitle(locale, row)} — ${row.facts.entityRef}`;
  const btn =
    "am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] am-transition-colors";
  return (
    <div data-row-ignore className={cn("relative z-[2] flex items-center justify-end gap-1", className)}>
      {row.status === "open" ? (
        <>
          <button
            type="button"
            className={cn(btn, "text-[var(--am-blue-700)] hover:border-[var(--am-blue-700)]")}
            title={tsa(locale, "san.act.ack")}
            aria-label={`${tsa(locale, "san.act.ack")} — ${label}`}
            onClick={() => onAction({ kind: "ack", key: row.key, label })}
          >
            <CheckCheck className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            className={cn(btn, "text-[var(--am-danger-600)] hover:border-[var(--am-danger-600)]")}
            title={tsa(locale, "san.act.dismiss")}
            aria-label={`${tsa(locale, "san.act.dismiss")} — ${label}`}
            onClick={() => onAction({ kind: "dismiss", key: row.key, label })}
          >
            <XCircle className="size-4" aria-hidden />
          </button>
        </>
      ) : row.status === "acknowledged" || row.status === "dismissed" ? (
        <button
          type="button"
          className={cn(btn, "text-[var(--am-text-secondary)] hover:border-[var(--am-blue-700)] hover:text-[var(--am-blue-700)]")}
          title={tsa(locale, "san.act.reopen")}
          aria-label={`${tsa(locale, "san.act.reopen")} — ${label}`}
          onClick={() => onAction({ kind: "reopen", key: row.key, label })}
        >
          <RotateCcw className="size-4" aria-hidden />
        </button>
      ) : null}
      <Link
        href={row.href}
        className={cn(btn, "text-[var(--am-text-secondary)] hover:border-[var(--am-blue-700)] hover:text-[var(--am-blue-700)]")}
        title={tsa(locale, "san.act.openRecord")}
        aria-label={`${tsa(locale, "san.act.openRecord")} — ${row.facts.entityRef}`}
      >
        <ExternalLink className="size-4 rtl:-scale-x-100" aria-hidden />
      </Link>
    </div>
  );
}

/* ─────────────────────────── Alerts table ─────────────────────────── */

export function AlertRowsTable({
  rows,
  onAction,
  now,
  showRule = true,
}: {
  rows: readonly SmartAlertFeedRow[];
  onAction: (s: AlertDialogState) => void;
  now: number;
  showRule?: boolean;
}) {
  const { locale } = useLocale();
  return (
    <>
      <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
        <table className="am-table w-full min-w-[920px] text-[12.5px]">
          <thead className={THEAD}>
            <tr>
              <th className={TH}>{tsa(locale, "san.table.alert")}</th>
              <th className={TH}>{tsa(locale, "san.table.reference")}</th>
              <th className={TH}>{tsa(locale, "san.table.condition")}</th>
              <th className={TH}>{tsa(locale, "san.table.severity")}</th>
              <th className={TH}>{tsa(locale, "san.table.status")}</th>
              <th className={TH}>{tsa(locale, "san.table.detected")}</th>
              <th className={cn(TH, "text-end")}>{tsa(locale, "san.table.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const amount = amountLabel(locale, r);
              const party = partyName(locale, r);
              const muted = r.status === "resolved" || r.status === "dismissed";
              return (
                <RecordTableRow key={r.key} className={muted ? "opacity-75" : undefined}>
                  <td className="relative px-3 py-2.5">
                    <StretchedRecordLink href={alertDetailsHref(r.key)} label={`${alertTitle(locale, r)} — ${r.facts.entityRef}`}>
                      <span className="flex min-w-0 items-center gap-2.5">
                        <AlertTypeIcon type={r.type} severity={r.severity} muted={muted} />
                        <span className="min-w-0">
                          <span className="block truncate font-bold text-[var(--am-text-primary)]">{alertTitle(locale, r)}</span>
                          <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                            {typeLabel(locale, r.type)}
                            {showRule && r.ruleCode ? (
                              <>
                                {" · "}
                                <span dir="ltr">{r.ruleCode}</span>
                              </>
                            ) : null}
                          </span>
                        </span>
                      </span>
                    </StretchedRecordLink>
                  </td>
                  <td className="max-w-[220px] px-3 py-2.5">
                    <span className="block truncate font-semibold text-[var(--am-text-primary)]" dir="ltr">
                      {r.facts.entityRef}
                    </span>
                    {party ? <span className="block truncate text-[11px] text-[var(--am-text-muted)]">{party}</span> : null}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={cn(
                        "block whitespace-nowrap font-semibold",
                        r.severity === "critical" ? "text-[var(--am-danger-600)]" : r.severity === "warning" ? "text-[var(--am-warning-600)]" : "text-[var(--am-text-primary)]",
                      )}
                    >
                      {conditionLabel(locale, r)}
                    </span>
                    {amount ? (
                      <span className="block text-[11px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                        {amount}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2.5">
                    <SeverityBadge severity={r.severity} />
                  </td>
                  <td className="px-3 py-2.5">
                    <AlertStatusBadge status={r.status} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <span className="block text-[var(--am-text-secondary)]">{formatDateTime(r.firstSeenAt, locale)}</span>
                    <span className="block text-[11px] text-[var(--am-text-muted)]">
                      {r.status === "resolved" && r.resolvedAt ? formatDateTime(r.resolvedAt, locale) : formatAge(locale, r.firstSeenAt, now)}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <RowActions row={r} onAction={onAction} />
                  </td>
                </RecordTableRow>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
        {rows.map((r) => (
          <li key={r.key} className="relative">
            <RecordCardLink href={alertDetailsHref(r.key)} label={`${alertTitle(locale, r)} — ${r.facts.entityRef}`} className="px-3.5 py-3">
              <div className="flex items-start gap-2.5">
                <AlertTypeIcon type={r.type} severity={r.severity} muted={r.status === "resolved" || r.status === "dismissed"} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{alertTitle(locale, r)}</p>
                    <SeverityBadge severity={r.severity} className="shrink-0" />
                  </div>
                  <p className="truncate text-[11.5px] text-[var(--am-text-muted)]">
                    <span dir="ltr">{r.facts.entityRef}</span>
                    {partyName(locale, r) ? ` · ${partyName(locale, r)}` : ""}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between gap-2 pe-[84px] text-[12px]">
                    <span className="truncate font-semibold text-[var(--am-text-primary)]">{conditionLabel(locale, r)}</span>
                    <AlertStatusBadge status={r.status} className="shrink-0" />
                  </div>
                </div>
              </div>
            </RecordCardLink>
            <RowActions row={r} onAction={onAction} className="absolute bottom-2.5 end-3" />
          </li>
        ))}
      </ul>
    </>
  );
}

function AlertsTableCard({
  rows,
  rules,
  tab,
  onTab,
  typeFilter,
  onTypeFilter,
  onAction,
  anchorRef,
  now,
}: {
  rows: readonly SmartAlertFeedRow[];
  rules: readonly SmartAlertRuleRecord[];
  tab: TableTab;
  onTab: (t: TableTab) => void;
  typeFilter: SmartAlertType | "all";
  onTypeFilter: (t: SmartAlertType | "all") => void;
  onAction: (s: AlertDialogState) => void;
  anchorRef: React.RefObject<HTMLDivElement | null>;
  now: number;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState<SmartAlertSeverity | "all">("all");
  const [role, setRole] = useState<SmartAlertRoleId | "all">("all");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const visible = useMemo(() => {
    const byId = new Map(rules.map((r) => [r.id, r]));
    return rows.filter((r) => ruleVisibleTo(r.ruleId ? byId.get(r.ruleId) : undefined, role));
  }, [rows, rules, role]);

  const counts = useMemo(() => {
    const c: Record<TableTab, number> = { open: 0, acknowledged: 0, dismissed: 0, resolved: 0, all: visible.length };
    for (const r of visible) c[r.status] += 1;
    return c;
  }, [visible]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visible
      .filter((r) => tab === "all" || r.status === tab)
      .filter((r) => typeFilter === "all" || r.type === typeFilter)
      .filter((r) => severity === "all" || r.severity === severity)
      .filter((r) =>
        !q
          ? true
          : `${r.facts.entityRef} ${r.facts.partyEn ?? ""} ${r.facts.partyAr ?? ""} ${r.titleEn} ${r.titleAr} ${r.bodyEn} ${r.bodyAr} ${r.ruleCode ?? ""} ${r.facts.containerNumber ?? ""}`
              .toLowerCase()
              .includes(q),
      );
  }, [visible, tab, typeFilter, severity, query]);

  function exportModel(): DocumentExportModel {
    const stamp = new Date().toISOString().slice(0, 10);
    return {
      documentId: `ALERTS-${stamp}`,
      title: tsa(locale, "san.table.title"),
      subtitle: `${statusLabel(locale, tab)} · ${formatDateTime(new Date(now).toISOString(), locale)}`,
      kindLabel: tsa(locale, "san.title"),
      locale,
      meta: [
        { label: tsa(locale, "san.kpi.open"), value: formatCount(counts.open, locale) },
        { label: tsa(locale, "san.kpi.ack"), value: formatCount(counts.acknowledged, locale) },
        { label: tsa(locale, "san.kpi.resolved"), value: formatCount(counts.resolved, locale) },
      ],
      columns: [
        { key: "alert", label: tsa(locale, "san.table.alert") },
        { key: "type", label: tsa(locale, "san.d.type") },
        { key: "ref", label: tsa(locale, "san.table.reference") },
        { key: "party", label: tsa(locale, "san.d.party") },
        { key: "cond", label: tsa(locale, "san.table.condition") },
        { key: "amount", label: tsa(locale, "san.d.amount") },
        { key: "severity", label: tsa(locale, "san.table.severity") },
        { key: "status", label: tsa(locale, "san.table.status") },
        { key: "detected", label: tsa(locale, "san.table.detected") },
        { key: "rule", label: tsa(locale, "san.d.kpi.rule") },
      ],
      rows: filtered.map((r) => ({
        cells: {
          alert: alertTitle(locale, r),
          type: typeLabel(locale, r.type),
          ref: r.facts.entityRef,
          party: partyName(locale, r),
          cond: conditionLabel(locale, r),
          amount: amountLabel(locale, r) ?? "",
          severity: severityLabel(locale, r.severity),
          status: statusLabel(locale, r.status),
          detected: formatDateTime(r.firstSeenAt, locale),
          rule: r.ruleCode ?? "",
        },
      })),
      notes: tsa(locale, "san.honesty"),
      fileStem: `smart-alerts-${stamp}`,
    };
  }

  const selectClass =
    "am-focus-ring h-8 max-w-[11rem] rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 text-[12px]";

  const header = (
    <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
      <div className="relative min-w-0 basis-full sm:basis-auto">
        <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tsa(locale, "san.table.search")}
          aria-label={tsa(locale, "san.table.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[12rem]"
        />
      </div>
      <select value={typeFilter} onChange={(e) => onTypeFilter(e.target.value as SmartAlertType | "all")} aria-label={tsa(locale, "san.d.type")} className={selectClass}>
        <option value="all">{tsa(locale, "san.table.allTypes")}</option>
        {SMART_ALERT_TYPES.map((t) => (
          <option key={t} value={t}>
            {typeLabel(locale, t)}
          </option>
        ))}
      </select>
      <select value={severity} onChange={(e) => setSeverity(e.target.value as SmartAlertSeverity | "all")} aria-label={tsa(locale, "san.table.severity")} className={selectClass}>
        <option value="all">{tsa(locale, "san.table.allSeverities")}</option>
        {SEVERITY_ORDER.map((s) => (
          <option key={s} value={s}>
            {severityLabel(locale, s)}
          </option>
        ))}
      </select>
      <select value={role} onChange={(e) => setRole(e.target.value as SmartAlertRoleId | "all")} aria-label={tsa(locale, "san.table.viewAs")} className={selectClass}>
        <option value="all">
          {tsa(locale, "san.table.viewAs")}: {tsa(locale, "san.table.everyone")}
        </option>
        {SMART_ALERT_ROLES.map((r) => (
          <option key={r.id} value={r.id}>
            {tsa(locale, "san.table.viewAs")}: {roleLabel(locale, r.id)}
          </option>
        ))}
      </select>
      <DocumentExportMenu getModel={exportModel} disabled={filtered.length === 0} compact align="end" />
    </div>
  );

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 flex-1 scroll-mt-20 flex-col">
      <DashboardCard
        title={tsa(locale, "san.table.title")}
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
            label={tsa(locale, "san.table.status")}
            options={(["open", "acknowledged", "dismissed", "resolved", "all"] as const).map((t) => ({
              id: t,
              label: statusLabel(locale, t),
              count: t === "all" ? undefined : counts[t],
            }))}
          />
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={BellOff} label={tsa(locale, "san.table.empty")} />
        ) : filtered.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tsa(locale, "san.table.noMatch")}</p>
        ) : (
          <>
            <AlertRowsTable rows={filtered.slice(0, limit)} onAction={onAction} now={now} />
            {filtered.length > limit ? (
              <div className="flex items-center justify-between gap-3 border-t border-[var(--am-border-default)] px-3.5 py-2.5 text-[12px] text-[var(--am-text-secondary)]">
                <span className="tabular-nums">
                  {formatCount(limit, locale)} / {formatCount(filtered.length, locale)}
                </span>
                <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
                  {tsa(locale, "san.table.more")}
                </button>
              </div>
            ) : null}
          </>
        )}
      </DashboardCard>
    </div>
  );
}

/* ─────────────────────────── Rules card ─────────────────────────── */

function RulesCard({
  rules,
  rows,
  onAdd,
  onRestore,
}: {
  rules: readonly SmartAlertRuleRecord[];
  rows: readonly SmartAlertFeedRow[];
  onAdd: () => void;
  onRestore: () => void;
}) {
  const { locale } = useLocale();
  const sorted = [...rules].sort(
    (a, b) =>
      (a.status === b.status ? 0 : a.status === "active" ? -1 : 1) ||
      SMART_ALERT_TYPES.indexOf(a.type) - SMART_ALERT_TYPES.indexOf(b.type) ||
      a.code.localeCompare(b.code),
  );
  return (
    <DashboardCard
      title={tsa(locale, "san.rules.title")}
      icon={<Workflow className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={onAdd}>
          <Plus className="size-3.5" aria-hidden />
          {tsa(locale, "san.newRule")}
        </button>
      }
    >
      {sorted.length === 0 ? (
        <EmptyState icon={Workflow} label={tsa(locale, "san.rules.empty")}>
          <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onRestore}>
            <Sparkles className="size-3.5" aria-hidden />
            {tsa(locale, "san.actions.restore")}
          </button>
        </EmptyState>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {sorted.map((r) => {
            const live = rows.filter((x) => x.ruleId === r.id && (x.status === "open" || x.status === "acknowledged"));
            const top = SEVERITY_ORDER.find((s) => live.some((x) => x.severity === s)) ?? "info";
            return (
              <li key={r.id}>
                <RecordCardLink href={alertRuleDetailsHref(r.id)} label={`${r.code} — ${ruleName(locale, r)}`} className="px-3.5 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <AlertTypeIcon type={r.type} severity={top} muted={r.status === "inactive"} />
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{ruleName(locale, r)}</p>
                        <p className="truncate text-[11px] text-[var(--am-text-muted)]">
                          <span dir="ltr">{r.code}</span>
                          {r.scope !== "all" ? ` · ${tsa(locale, `san.scope.${r.scope}` as SmartAlertsKey)}` : ""}
                        </p>
                      </div>
                    </div>
                    <StatusBadge
                      label={tsa(locale, r.status === "active" ? "san.rules.active" : "san.rules.inactive")}
                      tone={r.status === "active" ? "approved" : "inventory"}
                      className="shrink-0"
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 ps-[42px] text-[11px]">
                    <span className="truncate font-semibold text-[var(--am-text-secondary)]">{audienceLabel(locale, r)}</span>
                    <span className={cn("shrink-0 font-bold tabular-nums", live.length ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]")}>
                      {formatCount(live.length, locale)} <BellRing className="inline size-3 align-[-1px]" aria-hidden />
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

/* ─────────────────────────── Activity + channels ─────────────────────────── */

function actorName(locale: Locale, e: SmartAlertEvent) {
  return e.actor ? activityActorDisplayName(locale, e.actor) : tsa(locale, "san.activity.system");
}

function ActivityCard({ rows }: { rows: readonly SmartAlertFeedRow[] }) {
  const { locale } = useLocale();
  const events = rows
    .flatMap((r) => r.history.filter((e) => e.actor).map((e) => ({ e, r })))
    .sort((a, b) => b.e.at.localeCompare(a.e.at))
    .slice(0, 8);
  return (
    <DashboardCard
      title={tsa(locale, "san.activity.title")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {events.length === 0 ? (
        <EmptyState icon={MessageSquareText} label={tsa(locale, "san.activity.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {events.map(({ e, r }) => (
            <li key={`${r.key}-${e.at}-${e.action}`}>
              <RecordCardLink href={alertDetailsHref(r.key)} label={`${eventLabel(locale, e.action)} — ${r.facts.entityRef}`} className="px-3.5 py-2.5">
                <div className="flex items-start gap-2.5">
                  <AlertTypeIcon type={r.type} severity={r.severity} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] text-[var(--am-text-primary)]">
                      <span className="font-bold">{eventLabel(locale, e.action)}</span>
                      <span className="text-[var(--am-text-muted)]"> · </span>
                      <span dir="ltr">{r.facts.entityRef}</span>
                    </p>
                    {e.note ? <p className="truncate text-[11.5px] text-[var(--am-text-secondary)]">“{e.note}”</p> : null}
                    <p className="text-[11px] text-[var(--am-text-muted)]">
                      {actorName(locale, e)} · {formatDateTime(e.at, locale)}
                    </p>
                  </div>
                </div>
              </RecordCardLink>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

function ChannelsCard() {
  const { locale } = useLocale();
  const channels = [
    { id: "inApp", icon: MonitorSmartphone, on: true },
    { id: "topbar", icon: PanelTop, on: true },
    { id: "email", icon: Mail, on: false },
    { id: "sms", icon: MessageSquareText, on: false },
    { id: "whatsapp", icon: MessageCircle, on: false },
  ] as const;
  return (
    <DashboardCard
      title={tsa(locale, "san.channels.title")}
      icon={<BellRing className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3.5"
    >
      <ul className="flex flex-col gap-1.5">
        {channels.map((c) => {
          const Icon = c.icon;
          return (
            <li
              key={c.id}
              className={cn(
                "flex items-center justify-between gap-3 rounded-[10px] border px-3 py-2",
                c.on ? "border-[var(--am-border-default)]" : "border-dashed border-[var(--am-border-default)] bg-[var(--am-surface-page)]",
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon className={cn("size-4 shrink-0", c.on ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-muted)]")} aria-hidden />
                <span className={cn("truncate text-[12.5px] font-semibold", c.on ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-secondary)]")}>
                  {tsa(locale, `san.channels.${c.id}` as SmartAlertsKey)}
                </span>
              </span>
              {c.on ? (
                <StatusBadge label={tsa(locale, "san.channels.on")} tone="approved" className="shrink-0" />
              ) : (
                <span className="shrink-0 text-[11px] font-semibold text-[var(--am-text-muted)]">{tsa(locale, "san.channels.cr")}</span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-auto text-[11.5px] text-[var(--am-text-muted)]">{tsa(locale, "san.channels.thresholds")}</p>
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export function AlertsOverview() {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const snapshot = useSmartAlertsSnapshot();
  const allRules = useAlertRules();
  const rulesReady = useAlertRulesHydrated();
  const ready = mounted && Boolean(snapshot.refreshedAt);
  const rows = ready ? snapshot.rows : NO_ROWS;
  const rules = mounted && rulesReady ? allRules : NO_RULES;
  const [dialog, setDialog] = useState<AlertDialogState | null>(null);
  const [tab, setTab] = useState<TableTab>("open");
  const [typeFilter, setTypeFilter] = useState<SmartAlertType | "all">("all");
  const tableRef = useRef<HTMLDivElement>(null);
  const now = snapshot.refreshedAt ? new Date(snapshot.refreshedAt).getTime() : 0;

  const criticalOpen = rows.filter((r) => r.status === "open" && r.severity === "critical");
  const missingDefaults = rulesReady && SMART_ALERT_TYPES.some((t) => SMART_ALERT_TYPE_FIELDS[t].scopes.some((s) => !rules.some((r) => r.type === t && r.scope === s)));

  function refresh() {
    refreshSmartAlerts();
    toast.push(tsa(locale, "san.toast.refreshed"));
  }

  function restore() {
    const n = restoreDefaultAlertRules();
    refreshSmartAlerts();
    toast.push(tsa(locale, n > 0 ? "san.toast.restored" : "san.toast.nothingToRestore"));
  }

  function focusType(t: SmartAlertType) {
    setTypeFilter(t);
    setTab("all");
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tsa(locale, "san.title")}
          subtitle={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{tsa(locale, "san.tagline")}</span>
              {snapshot.refreshedAt ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2 py-0.5 text-[10.5px] font-semibold text-white/85">
                  <span className="size-1.5 rounded-full bg-emerald-300" aria-hidden />
                  {tsa(locale, "san.asOf")} {formatDateTime(snapshot.refreshedAt, locale)}
                </span>
              ) : null}
            </span>
          }
          leading={BANNER_MARK}
          actions={
            <>
              <button type="button" onClick={refresh} className={BANNER_GHOST_BUTTON_CLASS}>
                <RefreshCw className="size-4" aria-hidden />
                <span className="hidden sm:inline">{tsa(locale, "san.refresh")}</span>
              </button>
              <button type="button" onClick={() => setDialog({ kind: "rule" })} className={BANNER_BUTTON_CLASS}>
                <Plus className="size-4" aria-hidden />
                <span className="hidden sm:inline">{tsa(locale, "san.newRule")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <KpiRow rows={rows} rules={rules} />
        </div>
      </div>

      <AlertsHonestyNote className="relative z-[1]" />

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <SeverityMixCard rows={rows} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ByTypeCard rows={rows} rules={rules} onFilter={focusType} onAddRule={(t) => setDialog({ kind: "rule", type: t })} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ActionsCard
            criticalOpen={criticalOpen.length}
            missingDefaults={missingDefaults}
            onRefresh={refresh}
            onRule={() => setDialog({ kind: "rule" })}
            onAckCritical={() => setDialog({ kind: "bulkAck", keys: criticalOpen.map((r) => r.key) })}
            onRestore={restore}
          />
        </div>
      </div>

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <AlertsTableCard
            rows={rows}
            rules={rules}
            tab={tab}
            onTab={setTab}
            typeFilter={typeFilter}
            onTypeFilter={setTypeFilter}
            onAction={setDialog}
            anchorRef={tableRef}
            now={now}
          />
        </div>
        <div className="min-h-0 min-w-0">
          <RulesCard rules={rules} rows={rows} onAdd={() => setDialog({ kind: "rule" })} onRestore={restore} />
        </div>
      </div>

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <ActivityCard rows={rows} />
        </div>
        <div className="min-h-0 min-w-0">
          <ChannelsCard />
        </div>
      </div>

      <AlertDialogs state={dialog} onClose={() => setDialog(null)} />
    </div>
  );
}
