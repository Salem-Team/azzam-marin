"use client";

"use no memo";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Eye,
  KeyRound,
  LayoutGrid,
  Pencil,
  PieChart as PieIcon,
  Power,
  PowerOff,
  Search,
  ServerCog,
  ShieldCheck,
  ShieldUser,
  UserCheck,
  UserPlus,
  UserX,
  UsersRound,
  X,
} from "lucide-react";

import { ActorAvatar } from "@/components/audit/audit-shared";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import {
  ROLE_COLORS,
  ROLE_ICONS,
  RoleBadge,
  roleDuty,
  RowButton,
  SettingsHistoryCard,
  SettingsPage,
  StatusPill,
} from "@/components/settings/settings-shared";
import { UserFormDialog } from "@/components/settings/user-form-dialog";
import { TableCard } from "@/components/stock-movements/movements-shared";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { EmptyState, SEARCH_CLASS, SegmentedTabs, SELECT_CLASS, TH, THEAD } from "@/components/warehouses/warehouses-shared";
import { tsRole } from "@/i18n/settings";
import { tsx } from "@/i18n/settings-hub";
import { DEMO_SESSION_USER_ID } from "@/lib/activity-actor";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime } from "@/lib/format";
import { settingsUserDetailsHref } from "@/lib/record-routes";
import { rolePermissionKeys, setDemoPersona, useDemoPersona } from "@/lib/settings/demo-persona-store";
import { buildRoleAccess, buildUsersHub, SETTINGS_ROLES } from "@/lib/settings/settings-hub";
import { SettingsUserError, setSettingsUserStatus, useSettingsUsers } from "@/lib/settings/users-settings-store";
import { useLocale } from "@/providers/locale-provider";
import type { AnnexUserRole, SettingsUserRecord } from "@/types/settings";

type StatusFilter = "all" | "active" | "disabled";

function UsersHubInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const params = useSearchParams();
  const users = useSettingsUsers();
  const activity = useClientActivity();
  const persona = useDemoPersona();
  const hub = useMemo(() => buildUsersHub(users, activity), [users, activity]);
  const access = useMemo(
    () => Object.fromEntries(SETTINGS_ROLES.map((r) => [r, buildRoleAccess(rolePermissionKeys(r))])) as Record<AnnexUserRole, ReturnType<typeof buildRoleAccess>>,
    [],
  );

  const initialRole = params.get("role");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<AnnexUserRole | "all">(
    initialRole && (SETTINGS_ROLES as readonly string[]).includes(initialRole) ? (initialRole as AnnexUserRole) : "all",
  );
  const [status, setStatus] = useState<StatusFilter>("all");
  const [dialog, setDialog] = useState<{ editing: SettingsUserRecord | null } | null>(
    params.get("new") === "1" ? { editing: null } : null,
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (role !== "all" && u.role !== role) return false;
      if (status !== "all" && u.status !== status) return false;
      if (!q) return true;
      return [u.email, u.nameEn, u.nameAr, u.phone, u.id, tsRole("en", u.role), tsRole("ar", u.role)].join(" ").toLowerCase().includes(q);
    });
  }, [users, query, role, status]);

  function toggleStatus(u: SettingsUserRecord) {
    try {
      const next = u.status === "active" ? "disabled" : "active";
      setSettingsUserStatus(u.id, next);
      toast.push(tsx(locale, next === "active" ? "sx.users.enabledToast" : "sx.users.disabledToast"));
    } catch (err) {
      if (err instanceof SettingsUserError && err.code === "immutable-demo") toast.push(tsx(locale, "sx.users.cannotDemo"), "error");
      else if (err instanceof SettingsUserError && err.code === "last-admin") toast.push(tsx(locale, "sx.users.lastAdmin"), "error");
      else toast.push(tsx(locale, "sx.err.save"), "error");
    }
  }

  const t = hub.totals;
  const filtersActive = query.trim() !== "" || role !== "all" || status !== "all";

  return (
    <SettingsPage
      icon={ShieldUser}
      title={tsx(locale, "sx.users.title")}
      subtitle={tsx(locale, "sx.users.tagline")}
      actions={
        <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setDialog({ editing: null })}>
          <UserPlus className="size-4" aria-hidden />
          {tsx(locale, "sx.users.add")}
        </button>
      }
      kpiCount={6}
      kpis={
        <>
          <KpiTile icon={UsersRound} tone="blue" label={tsx(locale, "sx.users.kpi.users")} value={formatCount(t.users, locale)} footer={`${tsx(locale, "sx.users.kpi.usersFoot")}: ${formatCount(t.rolesInUse, locale)}`} />
          <KpiTile icon={UserCheck} tone="green" label={tsx(locale, "sx.users.kpi.active")} value={formatCount(t.active, locale)} footer={tsx(locale, "sx.users.kpi.activeFoot")} />
          <KpiTile icon={UserX} tone="red" valueTone={t.disabled ? "red" : "neutral"} label={tsx(locale, "sx.users.kpi.disabled")} value={formatCount(t.disabled, locale)} footer={tsx(locale, "sx.users.kpi.disabledFoot")} />
          <KpiTile icon={ShieldCheck} tone="purple" label={tsx(locale, "sx.users.kpi.admins")} value={formatCount(t.admins, locale)} footer={tsx(locale, "sx.users.kpi.adminsFoot")} />
          <KpiTile icon={LayoutGrid} tone="blue" valueTone="neutral" label={tsx(locale, "sx.users.kpi.roles")} value={formatCount(SETTINGS_ROLES.length, locale)} footer={tsx(locale, "sx.users.kpi.rolesFoot")} />
          <KpiTile icon={ServerCog} tone="orange" label={tsx(locale, "sx.users.kpi.sync")} value={formatCount(t.pendingSync, locale)} footer={tsx(locale, "sx.users.kpi.syncFoot")} />
        </>
      }
      honesty={tsx(locale, "sx.users.honesty")}
    >
      <div className="am-ptr-mid-grid">
        {/* Users by role */}
        <DashboardCard
          title={tsx(locale, "sx.users.byRole")}
          icon={<PieIcon className="size-3.5" aria-hidden />}
          headerTone="tab"
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-2 overflow-hidden p-3"
        >
          {users.length === 0 ? (
            <EmptyState icon={UsersRound} label={tsx(locale, "sx.users.empty")} />
          ) : (
            <DonutChartPanel
              data={SETTINGS_ROLES.filter((r) => hub.byRole[r].total > 0).map((r) => ({
                id: r,
                name: tsRole(locale, r),
                value: hub.byRole[r].total,
                color: ROLE_COLORS[r],
              }))}
              legendItems={SETTINGS_ROLES.filter((r) => hub.byRole[r].total > 0).map((r) => ({
                id: r,
                label: tsRole(locale, r),
                color: ROLE_COLORS[r],
                value: (
                  <button
                    type="button"
                    dir="ltr"
                    className="am-focus-ring rounded tabular-nums hover:text-[var(--am-blue-700)] hover:underline"
                    onClick={() => setRole(r)}
                    aria-label={`${tsRole(locale, r)}: ${formatCount(hub.byRole[r].total, locale)}`}
                  >
                    {formatCount(hub.byRole[r].total, locale)}
                  </button>
                ),
              }))}
              centerPrimary={formatCount(t.users, locale)}
              centerSecondary={tsx(locale, "sx.users.byRoleCenter")}
              tooltipFormatter={(v) => formatCount(v, locale)}
              size="md"
              legendStart
              fillHeight
              className="min-h-0 w-full flex-1"
            />
          )}
        </DashboardCard>

        {/* Role access */}
        <DashboardCard
          title={tsx(locale, "sx.users.matrix")}
          icon={<KeyRound className="size-3.5" aria-hidden />}
          headerTone="tab"
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col gap-1 p-2.5"
        >
          <ul className="flex flex-col gap-0.5">
            {SETTINGS_ROLES.map((r) => {
              const a = access[r];
              const Icon = ROLE_ICONS[r];
              const pct = Math.round((a.allowed / Math.max(1, a.total)) * 100);
              return (
                <li key={r}>
                  <button
                    type="button"
                    onClick={() => setRole(role === r ? "all" : r)}
                    aria-pressed={role === r}
                    title={roleDuty(locale, r)}
                    className={cn(
                      "am-focus-ring grid w-full grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-[8px] px-1.5 py-1.5 text-start am-transition-colors",
                      role === r ? "bg-[var(--am-blue-100)]" : "hover:bg-[var(--am-surface-page)]",
                    )}
                  >
                    <span
                      className="row-span-2 inline-flex size-7 items-center justify-center rounded-[8px]"
                      style={{ color: ROLE_COLORS[r], background: `color-mix(in srgb, ${ROLE_COLORS[r]} 10%, var(--am-surface-raised))` }}
                    >
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    <span className="truncate text-[12px] font-bold text-[var(--am-text-primary)]">{tsRole(locale, r)}</span>
                    <span className="text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                      {a.allowed}/{a.total}
                    </span>
                    <span className="col-span-2 mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--am-border-default)]">
                      <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: ROLE_COLORS[r] }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </DashboardCard>

        {/* Persona preview */}
        <DashboardCard
          title={tsx(locale, "sx.users.persona")}
          icon={<Eye className="size-3.5" aria-hidden />}
          headerTone="tab"
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
        >
          <p className="text-[11.5px] text-[var(--am-text-secondary)]">{tsx(locale, "sx.users.personaHint")}</p>
          <div role="radiogroup" aria-label={tsx(locale, "sx.users.persona")} className="grid grid-cols-2 gap-1.5">
            {(["all", ...SETTINGS_ROLES] as const).map((p) => {
              const selected = persona === p;
              const Icon = p === "all" ? LayoutGrid : ROLE_ICONS[p];
              return (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setDemoPersona(p)}
                  className={cn(
                    "am-focus-ring flex min-w-0 items-center gap-1.5 rounded-[8px] border px-2 py-1.5 text-start text-[11.5px] font-bold am-transition-colors",
                    selected
                      ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] text-[var(--am-blue-700)] shadow-[0_0_0_1px_var(--am-blue-700)]"
                      : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">{p === "all" ? tsx(locale, "sx.users.personaAll") : tsRole(locale, p)}</span>
                </button>
              );
            })}
          </div>
          {persona !== "all" ? (
            <p className="mt-auto flex items-center gap-1.5 rounded-[8px] bg-[color-mix(in_srgb,var(--am-warning-600)_10%,var(--am-surface-raised))] px-2 py-1.5 text-[11px] font-bold text-[var(--am-warning-600)]">
              <Eye className="size-3.5" aria-hidden />
              {tsx(locale, "sx.users.personaActive")}: {tsRole(locale, persona)} · <span dir="ltr">{access[persona].allowed}/{access[persona].total}</span>
            </p>
          ) : null}
        </DashboardCard>
      </div>

      <div className="am-ptr-bottom-grid">
        <div>
          <TableCard
            title={tsx(locale, "sx.users.directory")}
            icon={UsersRound}
            action={
              <span className="text-[11.5px] font-bold tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                {formatCount(filtered.length, locale)} / {formatCount(users.length, locale)}
              </span>
            }
          >
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--am-border-default)] px-3 py-2">
              <div className="relative min-w-[12rem] flex-1">
                <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={tsx(locale, "sx.users.search")}
                  aria-label={tsx(locale, "sx.users.search")}
                  className={SEARCH_CLASS}
                />
              </div>
              <select value={role} onChange={(e) => setRole(e.target.value as AnnexUserRole | "all")} aria-label={tsx(locale, "sx.users.col.role")} className={SELECT_CLASS}>
                <option value="all">{tsx(locale, "sx.users.allRoles")}</option>
                {SETTINGS_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {tsRole(locale, r)}
                  </option>
                ))}
              </select>
              <SegmentedTabs<StatusFilter>
                value={status}
                onChange={setStatus}
                label={tsx(locale, "sx.users.col.status")}
                options={[
                  { id: "all", label: tsx(locale, "sx.users.all") },
                  { id: "active", label: tsx(locale, "sx.users.active"), count: t.active },
                  { id: "disabled", label: tsx(locale, "sx.users.disabled"), count: t.disabled },
                ]}
              />
              {filtersActive ? (
                <button
                  type="button"
                  className="am-focus-ring inline-flex h-8 items-center gap-1 rounded-[7px] px-2 text-[11.5px] font-bold text-[var(--am-text-secondary)] hover:text-[var(--am-blue-700)]"
                  onClick={() => {
                    setQuery("");
                    setRole("all");
                    setStatus("all");
                  }}
                >
                  <X className="size-3.5" aria-hidden />
                  {tsx(locale, "sx.users.all")}
                </button>
              ) : null}
            </div>

            {filtered.length === 0 ? (
              <EmptyState icon={UsersRound} label={tsx(locale, users.length ? "sx.users.noMatch" : "sx.users.empty")} />
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[860px] text-[12.5px]">
                    <thead className={THEAD}>
                      <tr>
                        <th className={TH}>{tsx(locale, "sx.users.col.user")}</th>
                        <th className={TH}>{tsx(locale, "sx.users.col.role")}</th>
                        <th className={TH}>{tsx(locale, "sx.users.col.status")}</th>
                        <th className={cn(TH, "text-end")}>{tsx(locale, "sx.users.col.access")}</th>
                        <th className={cn(TH, "text-end")}>{tsx(locale, "sx.users.col.activity")}</th>
                        <th className={TH}>{tsx(locale, "sx.users.col.last")}</th>
                        <th className={cn(TH, "text-end")}>{tsx(locale, "sx.users.col.actions")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--am-border-default)]">
                      {filtered.map((u) => {
                        const name = locale === "ar" ? u.nameAr || u.nameEn : u.nameEn || u.nameAr;
                        const a = hub.activityByUser.get(u.id);
                        const isSelf = u.id === DEMO_SESSION_USER_ID;
                        return (
                          <RecordTableRow key={u.id} className={u.status !== "active" ? "opacity-70" : undefined}>
                            <td className="px-3 py-2.5">
                              <StretchedRecordLink href={settingsUserDetailsHref(u.id)} label={`${tsx(locale, "sx.users.open")} ${name}`}>
                                <span className="flex items-center gap-2.5">
                                  <ActorAvatar name={name} size={32} />
                                  <span className="min-w-0">
                                    <span className="block truncate font-bold text-[var(--am-blue-700)]" dir="auto">
                                      {name}
                                    </span>
                                    <span className="block truncate text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                      {u.email}
                                    </span>
                                  </span>
                                </span>
                              </StretchedRecordLink>
                            </td>
                            <td className="px-3 py-2.5">
                              <RoleBadge role={u.role} />
                            </td>
                            <td className="px-3 py-2.5">
                              <StatusPill active={u.status === "active"} />
                            </td>
                            <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                              {access[u.role].allowed}/{access[u.role].total}
                            </td>
                            <td className="px-3 py-2.5 text-end font-bold tabular-nums">{formatCount(a?.performed ?? 0, locale)}</td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-[11.5px] tabular-nums text-[var(--am-text-secondary)]">
                              {a?.lastAt ? formatDateTime(a.lastAt, locale) : "—"}
                            </td>
                            <td className="px-3 py-2">
                              <span className="flex items-center justify-end gap-1.5">
                                <RowButton icon={Pencil} label={tsx(locale, "sx.edit")} onClick={() => setDialog({ editing: u })} />
                                <RowButton
                                  icon={u.status === "active" ? PowerOff : Power}
                                  label={tsx(locale, u.status === "active" ? "sx.users.disable" : "sx.users.enable")}
                                  danger={u.status === "active"}
                                  disabled={isSelf}
                                  onClick={() => toggleStatus(u)}
                                />
                              </span>
                            </td>
                          </RecordTableRow>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
                  {filtered.map((u) => {
                    const name = locale === "ar" ? u.nameAr || u.nameEn : u.nameEn || u.nameAr;
                    const a = hub.activityByUser.get(u.id);
                    return (
                      <li key={u.id}>
                        <RecordCardLink href={settingsUserDetailsHref(u.id)} label={name} className="flex gap-3 px-3.5 py-3">
                          <ActorAvatar name={name} size={36} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-start justify-between gap-2">
                              <span className="truncate text-[13px] font-bold text-[var(--am-text-primary)]" dir="auto">
                                {name}
                              </span>
                              <StatusPill active={u.status === "active"} />
                            </span>
                            <span className="block truncate text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                              {u.email}
                            </span>
                            <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--am-text-secondary)]">
                              <RoleBadge role={u.role} size="sm" />
                              <span className="tabular-nums">
                                {tsx(locale, "sx.users.col.activity")}: {formatCount(a?.performed ?? 0, locale)}
                              </span>
                            </span>
                          </span>
                        </RecordCardLink>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </TableCard>
        </div>
        <div>
          <SettingsHistoryCard title={tsx(locale, "sx.users.recent")} events={hub.userEvents} entityType="user" />
        </div>
      </div>

      {dialog ? (
        <UserFormDialog
          users={users}
          editing={dialog.editing}
          onClose={() => setDialog(null)}
          onSaved={(_, created) => toast.push(tsx(locale, created ? "sx.uf.created" : "sx.uf.updated"))}
        />
      ) : null}
    </SettingsPage>
  );
}

export function UsersHub() {
  return (
    <ToastProvider>
      <UsersHubInner />
    </ToastProvider>
  );
}
