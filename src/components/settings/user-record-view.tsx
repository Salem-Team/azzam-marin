"use client";

"use no memo";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Activity,
  ArrowLeft,
  CalendarClock,
  CalendarPlus,
  Check,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Mail,
  Pencil,
  Phone,
  Power,
  PowerOff,
  ScrollText,
  ServerCog,
  SlidersHorizontal,
  UserRound,
  X,
} from "lucide-react";

import { ActorAvatar, entityLabel } from "@/components/audit/audit-shared";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import {
  eventSummary,
  ROLE_ICONS,
  RoleBadge,
  roleDuty,
  SettingsHistoryCard,
  SettingsPage,
  StatusPill,
} from "@/components/settings/settings-shared";
import { UserFormDialog } from "@/components/settings/user-form-dialog";
import { UserPasswordDialog } from "@/components/settings/user-password-dialog";
import { ProfileRow, TableCard } from "@/components/stock-movements/movements-shared";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { EmptyState, TH, THEAD } from "@/components/warehouses/warehouses-shared";
import { tsRole } from "@/i18n/settings";
import { tsx, type SettingsHubKey } from "@/i18n/settings-hub";
import { DEMO_SESSION_USER_ID } from "@/lib/activity-actor";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { COST_VISIBILITY_CLASSES, useCostVisibilityPrefs } from "@/lib/cost-visibility";
import { formatCount, formatDateTime } from "@/lib/format";
import { isOfflineInstall } from "@/lib/offline-seed";
import { useSessionUser } from "@/lib/use-session-user";
import { auditEntryDetailsHref, auditLogHref } from "@/lib/record-routes";
import { rolePermissionKeys, setDemoPersona, useDemoPersona } from "@/lib/settings/demo-persona-store";
import { buildRoleAccess, resolveCostMatrix } from "@/lib/settings/settings-hub";
import { SettingsUserError, setSettingsUserStatus, useSettingsUsers, useUsersSettingsHydrated } from "@/lib/settings/users-settings-store";
import { useLocale } from "@/providers/locale-provider";

const OPS_LIMIT = 40;

function UserRecordInner({ userId }: { userId: string }) {
  const { locale, t } = useLocale();
  const toast = useToast();
  const hydrated = useUsersSettingsHydrated();
  const users = useSettingsUsers();
  const activity = useClientActivity();
  const prefs = useCostVisibilityPrefs();
  const persona = useDemoPersona();
  const [editing, setEditing] = useState(false);
  const [settingPassword, setSettingPassword] = useState(false);
  const sessionUser = useSessionUser();
  const user = users.find((u) => u.id === userId) ?? null;

  const access = useMemo(() => (user ? buildRoleAccess(rolePermissionKeys(user.role)) : null), [user]);
  const cost = useMemo(() => (user ? resolveCostMatrix(prefs)[user.role] : null), [user, prefs]);
  const ops = useMemo(() => activity.filter((e) => e.actorUserId === userId), [activity, userId]);
  const changes = useMemo(() => activity.filter((e) => e.entityType === "user" && e.entityId === userId).slice(0, 8), [activity, userId]);

  const back = (
    <Link href="/settings/users" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
      <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
      {tsx(locale, "sx.ud.back")}
    </Link>
  );

  if (!user || !access || !cost) {
    return (
      <SettingsPage icon={UserRound} title={tsx(locale, "sx.users.title")} eyebrow={back} kpiCount={0} kpis={null} tabs={false}>
        <DashboardCard headerTone="plain" className="h-auto" bodyClassName="p-0">
          <EmptyState icon={UserRound} label={hydrated ? tsx(locale, "sx.ud.notFound") : "…"}>
            <Link href="/settings/users" className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
              {tsx(locale, "sx.ud.back")}
            </Link>
          </EmptyState>
        </DashboardCard>
      </SettingsPage>
    );
  }

  const name = locale === "ar" ? user.nameAr || user.nameEn : user.nameEn || user.nameAr;
  const isSelf = user.id === (sessionUser?.id ?? DEMO_SESSION_USER_ID);
  // Sign-in passwords exist only on the offline install; only an administrator sets them.
  const canSetPassword = isOfflineInstall() && sessionUser?.role === "admin" && user.status === "active";
  const RoleIcon = ROLE_ICONS[user.role];
  const visibleClasses = COST_VISIBILITY_CLASSES.filter((c) => cost[c]).length;

  function toggleStatus() {
    if (!user) return;
    try {
      const next = user.status === "active" ? "disabled" : "active";
      setSettingsUserStatus(user.id, next);
      toast.push(tsx(locale, next === "active" ? "sx.users.enabledToast" : "sx.users.disabledToast"));
    } catch (err) {
      if (err instanceof SettingsUserError && err.code === "immutable-demo") toast.push(tsx(locale, "sx.users.cannotDemo"), "error");
      else if (err instanceof SettingsUserError && err.code === "last-admin") toast.push(tsx(locale, "sx.users.lastAdmin"), "error");
      else toast.push(tsx(locale, "sx.err.save"), "error");
    }
  }

  return (
    <SettingsPage
      icon={UserRound}
      eyebrow={back}
      title={<span dir="auto">{name}</span>}
      subtitle={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span dir="ltr">{user.email}</span>
          <span aria-hidden>·</span>
          <span>{tsRole(locale, user.role)}</span>
        </span>
      }
      actions={
        <>
          <button
            type="button"
            className={BANNER_GHOST_BUTTON_CLASS}
            onClick={() => setDemoPersona(persona === user.role ? "all" : user.role)}
            aria-pressed={persona === user.role}
          >
            <Eye className="size-4" aria-hidden />
            {persona === user.role ? tsx(locale, "sx.users.personaAll") : tsx(locale, "sx.ud.previewRole")}
          </button>
          <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={toggleStatus} disabled={isSelf}>
            {user.status === "active" ? <PowerOff className="size-4" aria-hidden /> : <Power className="size-4" aria-hidden />}
            {tsx(locale, user.status === "active" ? "sx.users.disable" : "sx.users.enable")}
          </button>
          {canSetPassword ? (
            <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setSettingPassword(true)}>
              <KeyRound className="size-4" aria-hidden />
              {locale === "ar" ? "كلمة السر" : "Password"}
            </button>
          ) : null}
          <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setEditing(true)}>
            <Pencil className="size-4" aria-hidden />
            {tsx(locale, "sx.edit")}
          </button>
        </>
      }
      kpiCount={5}
      kpis={
        <>
          <KpiTile icon={RoleIcon} tone="blue" valueTone="neutral" label={tsx(locale, "sx.ud.kpi.role")} value={tsRole(locale, user.role)} footer={<span className="line-clamp-1">{roleDuty(locale, user.role)}</span>} />
          <KpiTile icon={KeyRound} tone="purple" label={tsx(locale, "sx.ud.kpi.access")} value={`${access.allowed}/${access.total}`} footer={`${Math.round((access.allowed / Math.max(1, access.total)) * 100)}%`} />
          <KpiTile icon={SlidersHorizontal} tone="orange" valueTone="neutral" label={tsx(locale, "sx.ud.kpi.cost")} value={`${visibleClasses}/${COST_VISIBILITY_CLASSES.length}`} href="/settings/cost-visibility" footer={tsx(locale, "sx.ud.costEdit")} />
          <KpiTile icon={Activity} tone="blue" label={tsx(locale, "sx.ud.kpi.ops")} value={formatCount(ops.length, locale)} footer={ops[0] ? formatDateTime(ops[0].createdAt, locale) : "—"} />
          <KpiTile
            icon={user.status === "active" ? Check : X}
            tone={user.status === "active" ? "green" : "red"}
            label={tsx(locale, "sx.ud.kpi.status")}
            value={tsx(locale, user.status === "active" ? "sx.users.active" : "sx.users.disabled")}
            footer={tsx(locale, user.status === "active" ? "sx.uf.activeHint" : "sx.uf.disabledHint")}
          />
        </>
      }
      honesty={tsx(locale, "sx.users.honesty")}
    >
      <div className="am-ptr-mid-grid">
        <DashboardCard title={tsx(locale, "sx.ud.profile")} icon={<UserRound className="size-3.5" aria-hidden />} headerTone="tab" className="min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col px-3 py-1.5">
          <div className="flex items-center gap-3 border-b border-[var(--am-border-default)] py-2.5">
            <ActorAvatar name={name} size={44} />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-bold text-[var(--am-text-primary)]" dir="auto">
                {locale === "ar" ? user.nameEn : user.nameAr}
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <RoleBadge role={user.role} size="sm" />
                <StatusPill active={user.status === "active"} />
              </div>
            </div>
          </div>
          <div className="divide-y divide-[var(--am-border-default)]">
            <ProfileRow icon={Mail} label={tsx(locale, "sx.uf.email")} value={user.email} ltr />
            <ProfileRow icon={Phone} label={tsx(locale, "sx.uf.phone")} value={user.phone} ltr />
            <ProfileRow icon={Fingerprint} label={tsx(locale, "sx.ud.userId")} value={<span className="font-mono text-[12px]">{user.id}</span>} ltr />
            <ProfileRow icon={CalendarPlus} label={tsx(locale, "sx.ud.created")} value={formatDateTime(user.createdAt, locale)} />
            <ProfileRow icon={CalendarClock} label={tsx(locale, "sx.ud.updated")} value={formatDateTime(user.updatedAt, locale)} />
            <ProfileRow icon={ServerCog} label={tsx(locale, "sx.ud.account")} value={user.serverUserId ?? tsx(locale, "sx.users.kpi.sync")} />
          </div>
        </DashboardCard>

        <DashboardCard title={tsx(locale, "sx.ud.access")} icon={<KeyRound className="size-3.5" aria-hidden />} headerTone="tab" className="min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3 lg:max-h-[420px]">
          <p className="text-[11.5px] text-[var(--am-text-secondary)]">{roleDuty(locale, user.role)}</p>
          {access.groups.map((g) => (
            <div key={g.groupId}>
              <p className="mb-1 flex items-center justify-between text-[11px] font-bold text-[var(--am-text-muted)]">
                <span>{t(g.labelKey)}</span>
                <span className="tabular-nums" dir="ltr">
                  {g.allowed}/{g.items.length}
                </span>
              </p>
              <ul className="flex flex-wrap gap-1">
                {g.items.map((i) => (
                  <li key={i.id}>
                    <span
                      className={cn(
                        "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold",
                        i.allowed
                          ? "border-[color-mix(in_srgb,var(--am-success-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-success-600)_7%,var(--am-surface-raised))] text-[var(--am-text-primary)]"
                          : "border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-[var(--am-text-muted)] line-through decoration-[var(--am-text-muted)]/50",
                      )}
                    >
                      {i.allowed ? <Check className="size-3 text-[var(--am-success-600)]" aria-hidden /> : <X className="size-3" aria-hidden />}
                      {t(i.labelKey)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </DashboardCard>

        <DashboardCard
          title={tsx(locale, "sx.ud.costTitle")}
          icon={<SlidersHorizontal className="size-3.5" aria-hidden />}
          headerTone="tab"
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col gap-1.5 p-3"
        >
          <ul className="flex flex-col gap-1.5">
            {COST_VISIBILITY_CLASSES.map((c) => (
              <li key={c} className="flex items-center gap-2.5 rounded-[10px] border border-[var(--am-border-default)] px-2.5 py-2">
                <span
                  className={cn(
                    "inline-flex size-7 shrink-0 items-center justify-center rounded-[8px]",
                    cost[c] ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" : "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]",
                  )}
                >
                  {cost[c] ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-bold text-[var(--am-text-primary)]">{tsx(locale, `sx.cv.class.${c}` as SettingsHubKey)}</span>
                  <span className="block truncate text-[10.5px] text-[var(--am-text-muted)]">{tsx(locale, `sx.cv.class.${c}.desc` as SettingsHubKey)}</span>
                </span>
                <span className={cn("text-[11px] font-bold", cost[c] ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-muted)]")}>
                  {tsx(locale, cost[c] ? "sx.cv.on" : "sx.cv.off")}
                </span>
              </li>
            ))}
          </ul>
          <Link href="/settings/cost-visibility" className="am-focus-ring mt-auto self-start rounded text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline">
            {tsx(locale, "sx.ud.costEdit")}
          </Link>
        </DashboardCard>
      </div>

      <div className="am-ptr-bottom-grid">
        <div>
          <TableCard
            title={tsx(locale, "sx.ud.activity")}
            icon={ScrollText}
            action={
              ops.length ? (
                <Link href={auditLogHref({ actor: user.id })} className="am-focus-ring rounded text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline">
                  {tsx(locale, "sx.ud.allOps")} ({formatCount(ops.length, locale)})
                </Link>
              ) : undefined
            }
          >
            {ops.length === 0 ? (
              <EmptyState icon={ScrollText} label={tsx(locale, "sx.ud.activityEmpty")} />
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[640px] text-[12.5px]">
                    <thead className={THEAD}>
                      <tr>
                        <th className={TH}>{tsx(locale, "sx.users.col.last")}</th>
                        <th className={TH}>{tsx(locale, "sx.users.col.activity")}</th>
                        <th className={TH}>{tsx(locale, "sx.dn.col.doc")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--am-border-default)]">
                      {ops.slice(0, OPS_LIMIT).map((e) => (
                        <RecordTableRow key={e.id}>
                          <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">
                            <StretchedRecordLink href={auditEntryDetailsHref(e.id)} label={eventSummary(e, locale)}>
                              <span className="block font-semibold text-[var(--am-blue-700)]">{formatDateTime(e.createdAt, locale)}</span>
                              <span className="block font-mono text-[10.5px] text-[var(--am-text-muted)]" dir="ltr">
                                {e.id}
                              </span>
                            </StretchedRecordLink>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="line-clamp-2 text-[var(--am-text-primary)]" dir="auto">
                              {eventSummary(e, locale)}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">
                            {entityLabel(e.entityType, locale)}{" "}
                            <span className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                              {e.entityId}
                            </span>
                          </td>
                        </RecordTableRow>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
                  {ops.slice(0, OPS_LIMIT).map((e) => (
                    <li key={e.id}>
                      <RecordCardLink href={auditEntryDetailsHref(e.id)} label={eventSummary(e, locale)} className="block px-3.5 py-3">
                        <span className="line-clamp-2 text-[13px] font-semibold text-[var(--am-text-primary)]" dir="auto">
                          {eventSummary(e, locale)}
                        </span>
                        <span className="mt-0.5 block text-[11px] tabular-nums text-[var(--am-text-muted)]">
                          {formatDateTime(e.createdAt, locale)} · {entityLabel(e.entityType, locale)}
                        </span>
                      </RecordCardLink>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </TableCard>
        </div>
        <div>
          <SettingsHistoryCard title={tsx(locale, "sx.ud.changes")} events={changes} emptyLabel={tsx(locale, "sx.ud.changesEmpty")} entityType="user" />
        </div>
      </div>

      {editing ? (
        <UserFormDialog
          users={users}
          editing={user}
          onClose={() => setEditing(false)}
          onSaved={() => toast.push(tsx(locale, "sx.uf.updated"))}
        />
      ) : null}
      <UserPasswordDialog
        open={settingPassword}
        onClose={() => setSettingPassword(false)}
        user={user}
        onSaved={(message) => toast.push(message)}
      />
    </SettingsPage>
  );
}

export function UserRecordView({ userId }: { userId: string }) {
  return (
    <ToastProvider>
      <UserRecordInner userId={userId} />
    </ToastProvider>
  );
}
