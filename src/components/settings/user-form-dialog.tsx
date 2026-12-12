"use client";

"use no memo";

import { useMemo, useState } from "react";
import { Check, KeyRound, Mail, Pencil, Phone, UserPlus, UserRound } from "lucide-react";

import { ActorAvatar } from "@/components/audit/audit-shared";
import {
  DialogSection,
  ErrorBanner,
  Field,
  inputClass,
  ROLE_COLORS,
  ROLE_ICONS,
  RoleBadge,
  roleDuty,
  StatusPill,
} from "@/components/settings/settings-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { tsRole } from "@/i18n/settings";
import { tsx, type SettingsHubKey } from "@/i18n/settings-hub";
import { cn } from "@/lib/cn";
import { DEMO_SESSION_USER_ID } from "@/lib/activity-actor";
import { rolePermissionKeys } from "@/lib/settings/demo-persona-store";
import { buildRoleAccess, SETTINGS_ROLES, validateUserForm, type UserFieldErrors } from "@/lib/settings/settings-hub";
import {
  createSettingsUser,
  SettingsUserError,
  updateSettingsUser,
} from "@/lib/settings/users-settings-store";
import { useLocale } from "@/providers/locale-provider";
import type { SettingsUserFormValues, SettingsUserRecord } from "@/types/settings";

const EMPTY: SettingsUserFormValues = { email: "", nameEn: "", nameAr: "", role: "readonly", status: "active", phone: "" };

interface Props {
  users: readonly SettingsUserRecord[];
  editing: SettingsUserRecord | null;
  onClose: () => void;
  onSaved: (user: SettingsUserRecord, created: boolean) => void;
}

/**
 * Add / edit user (Annex 01 §2.1 — the system administrator adds, edits and
 * disables users and assigns their role). Brand popup: preview card + steps.
 */
export function UserFormDialog({ users, editing, onClose, onSaved }: Props) {
  const { locale } = useLocale();
  const isEdit = Boolean(editing);
  const isSelf = editing?.id === DEMO_SESSION_USER_ID;
  const [form, setForm] = useState<SettingsUserFormValues>(
    editing
      ? { email: editing.email, nameEn: editing.nameEn, nameAr: editing.nameAr, role: editing.role, status: editing.status, phone: editing.phone }
      : EMPTY,
  );
  const [touched, setTouched] = useState<Partial<Record<keyof SettingsUserFormValues, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const errors: UserFieldErrors = useMemo(() => validateUserForm(form, users, editing?.id), [form, users, editing]);
  const access = useMemo(() => buildRoleAccess(rolePermissionKeys(form.role)), [form.role]);
  const show = (k: keyof UserFieldErrors) => (submitted || touched[k]) && errors[k] ? tsx(locale, `sx.err.${errors[k]}` as SettingsHubKey) : null;

  function set<K extends keyof SettingsUserFormValues>(k: K, v: SettingsUserFormValues[K]) {
    setForm((f) => ({ ...f, [k]: v }));
    setError(null);
  }

  function save(another = false) {
    setSubmitted(true);
    if (Object.keys(errors).length > 0) return;
    try {
      const saved = editing ? updateSettingsUser(editing.id, form) : createSettingsUser(form);
      onSaved(saved, !editing);
      if (another && !editing) {
        setForm(EMPTY);
        setTouched({});
        setSubmitted(false);
      } else onClose();
    } catch (err) {
      if (err instanceof SettingsUserError) {
        if (err.code === "duplicate-email") setError(tsx(locale, "sx.err.duplicate"));
        else if (err.code === "immutable-demo") setError(tsx(locale, "sx.users.cannotDemo"));
        else if (err.code === "last-admin") setError(tsx(locale, "sx.users.lastAdmin"));
        else setError(tsx(locale, "sx.err.save"));
      } else setError(tsx(locale, "sx.err.save"));
    }
  }

  const displayName = (locale === "ar" ? form.nameAr || form.nameEn : form.nameEn || form.nameAr).trim();

  const footer = (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)] sm:inline-flex">
        <KeyRound className="size-3.5" aria-hidden />
        {tsx(locale, "sx.uf.noPassword")}
      </span>
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
          {tsx(locale, "sx.cancel")}
        </button>
        {!isEdit ? (
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => save(true)}>
            {tsx(locale, "sx.uf.saveAnother")}
          </button>
        ) : null}
        <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => save(false)}>
          <Check className="size-4" aria-hidden />
          {tsx(locale, "sx.uf.save")}
        </button>
      </div>
    </div>
  );

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="2xl"
      variant="brand"
      icon={isEdit ? <Pencil className="size-[18px]" aria-hidden /> : <UserPlus className="size-5" aria-hidden />}
      title={tsx(locale, isEdit ? "sx.uf.editTitle" : "sx.uf.addTitle")}
      subtitle={
        editing ? (
          <span dir="ltr" className="font-mono font-bold text-white">
            {editing.email}
          </span>
        ) : (
          tsx(locale, "sx.uf.newSubtitle")
        )
      }
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={footer}
    >
      <form
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          save(false);
        }}
        onKeyDown={(ev) => {
          if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
            ev.preventDefault();
            save(false);
          }
        }}
        className="grid gap-4 lg:grid-cols-[16.5rem_minmax(0,1fr)]"
      >
        {/* Live preview */}
        <aside className="flex min-w-0 flex-col gap-3 self-start rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 shadow-[var(--am-shadow-sm)] lg:sticky lg:top-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.03em] text-[var(--am-text-muted)]">{tsx(locale, "sx.uf.preview")}</p>
          <div className="flex items-center gap-2.5">
            {displayName ? (
              <ActorAvatar name={displayName} size={44} />
            ) : (
              <span className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--am-surface-page)] text-[var(--am-text-muted)]">
                <UserRound className="size-5" aria-hidden />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-[14px] font-bold text-[var(--am-text-primary)]" dir="auto">
                {displayName || "—"}
              </p>
              <p className="truncate text-[11.5px] text-[var(--am-text-muted)]" dir="ltr">
                {form.email || "name@company.com"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <RoleBadge role={form.role} />
            <StatusPill active={form.status === "active"} />
          </div>
          <p className="text-[11.5px] leading-snug text-[var(--am-text-secondary)]">{roleDuty(locale, form.role)}</p>
          <div className="rounded-[10px] bg-[var(--am-surface-page)] p-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{tsx(locale, "sx.users.col.access")}</span>
              <span className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                {access.allowed}/{access.total}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--am-border-default)]">
              <div
                className="h-full rounded-full"
                style={{ width: `${Math.round((access.allowed / Math.max(1, access.total)) * 100)}%`, background: ROLE_COLORS[form.role] }}
              />
            </div>
            <ul className="mt-2 flex flex-col gap-1">
              {access.groups.map((g) => (
                <li key={g.groupId} className="flex items-center justify-between gap-2 text-[11px]">
                  <GroupLabel labelKey={g.labelKey} dim={g.allowed === 0} />
                  <span className={cn("tabular-nums", g.allowed === 0 ? "text-[var(--am-text-muted)]" : "font-bold text-[var(--am-text-primary)]")} dir="ltr">
                    {g.allowed}/{g.items.length}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-3.5">
          <ErrorBanner message={error} />

          <DialogSection n={1} title={tsx(locale, "sx.uf.identity")}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="uf-name-en" label={tsx(locale, "sx.uf.nameEn")} required error={show("nameEn")}>
                <input
                  id="uf-name-en"
                  dir="ltr"
                  autoFocus
                  value={form.nameEn}
                  onChange={(e) => set("nameEn", e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, nameEn: true }))}
                  aria-invalid={Boolean(show("nameEn"))}
                  className={inputClass(show("nameEn"))}
                />
              </Field>
              <Field id="uf-name-ar" label={tsx(locale, "sx.uf.nameAr")} required error={show("nameAr")}>
                <input
                  id="uf-name-ar"
                  dir="rtl"
                  lang="ar"
                  value={form.nameAr}
                  onChange={(e) => set("nameAr", e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, nameAr: true }))}
                  aria-invalid={Boolean(show("nameAr"))}
                  className={inputClass(show("nameAr"))}
                />
              </Field>
            </div>
          </DialogSection>

          <DialogSection n={2} title={tsx(locale, "sx.uf.contact")}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="uf-email" label={tsx(locale, "sx.uf.email")} required error={show("email")}>
                <div className="relative">
                  <Mail className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
                  <input
                    id="uf-email"
                    type="email"
                    dir="ltr"
                    autoComplete="off"
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                    aria-invalid={Boolean(show("email"))}
                    className={cn(inputClass(show("email")), "ps-8")}
                  />
                </div>
              </Field>
              <Field id="uf-phone" label={tsx(locale, "sx.uf.phone")} error={show("phone")}>
                <div className="relative">
                  <Phone className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
                  <input
                    id="uf-phone"
                    type="tel"
                    dir="ltr"
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
                    aria-invalid={Boolean(show("phone"))}
                    className={cn(inputClass(show("phone")), "ps-8")}
                  />
                </div>
              </Field>
            </div>
          </DialogSection>

          <DialogSection n={3} title={tsx(locale, "sx.uf.role")}>
            <div role="radiogroup" aria-label={tsx(locale, "sx.uf.role")} className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {SETTINGS_ROLES.map((r) => {
                const selected = form.role === r;
                const Icon = ROLE_ICONS[r];
                const roleAccess = buildRoleAccess(rolePermissionKeys(r));
                const locked = isSelf && r !== "admin";
                return (
                  <button
                    key={r}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={locked}
                    onClick={() => set("role", r)}
                    className={cn(
                      "am-focus-ring relative flex min-h-[88px] flex-col items-start gap-1 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                      selected
                        ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-blue-700)]"
                        : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))]",
                    )}
                  >
                    {selected ? (
                      <span className="absolute end-2 top-2 inline-flex size-4 items-center justify-center rounded-full bg-[var(--am-blue-700)] text-white" aria-hidden>
                        <Check className="size-3" />
                      </span>
                    ) : null}
                    <span className="flex items-center gap-1.5">
                      <Icon className="size-4" style={{ color: ROLE_COLORS[r] }} aria-hidden />
                      <span className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{tsRole(locale, r)}</span>
                    </span>
                    <span className="line-clamp-2 text-[11px] leading-tight text-[var(--am-text-muted)]">{roleDuty(locale, r)}</span>
                    <span className="mt-auto text-[10.5px] font-bold tabular-nums text-[var(--am-text-secondary)]">
                      <span dir="ltr">{roleAccess.allowed}</span> {tsx(locale, "sx.uf.screens")}
                    </span>
                  </button>
                );
              })}
            </div>
          </DialogSection>

          <DialogSection n={4} title={tsx(locale, "sx.uf.status")}>
            <div role="radiogroup" aria-label={tsx(locale, "sx.uf.status")} className="grid gap-2 sm:grid-cols-2">
              {(["active", "disabled"] as const).map((s) => {
                const selected = form.status === s;
                const locked = isSelf && s === "disabled";
                return (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={locked}
                    onClick={() => set("status", s)}
                    className={cn(
                      "am-focus-ring flex items-center gap-2.5 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                      selected
                        ? s === "active"
                          ? "border-[var(--am-success-600)] bg-[color-mix(in_srgb,var(--am-success-600)_7%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-success-600)]"
                          : "border-[var(--am-text-secondary)] bg-[var(--am-surface-page)] shadow-[0_0_0_1px_var(--am-text-secondary)]"
                        : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))]",
                    )}
                  >
                    <StatusPill active={s === "active"} />
                    <span className="text-[11.5px] text-[var(--am-text-secondary)]">
                      {tsx(locale, s === "active" ? "sx.uf.activeHint" : "sx.uf.disabledHint")}
                    </span>
                  </button>
                );
              })}
            </div>
            {isSelf ? <p className="mt-2 text-[11px] font-semibold text-[var(--am-text-muted)]">{tsx(locale, "sx.users.cannotDemo")}</p> : null}
          </DialogSection>
        </div>
      </form>
    </ModalDialog>
  );
}

function GroupLabel({ labelKey, dim }: { labelKey: Parameters<ReturnType<typeof useLocale>["t"]>[0]; dim: boolean }) {
  const { t } = useLocale();
  return <span className={cn("truncate", dim ? "text-[var(--am-text-muted)]" : "text-[var(--am-text-secondary)]")}>{t(labelKey)}</span>;
}
