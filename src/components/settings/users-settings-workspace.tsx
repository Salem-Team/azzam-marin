"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ts, tsRole } from "@/i18n/settings";
import { to } from "@/i18n/ops";
import {
  setDemoPersona,
  useDemoPersona,
  type DemoPersonaId,
} from "@/lib/settings/demo-persona-store";
import {
  ANNEX_USER_ROLES,
  createSettingsUser,
  SettingsUserError,
  setSettingsUserStatus,
  updateSettingsUser,
  useSettingsUsers,
  useUsersSettingsHydrated,
} from "@/lib/settings/users-settings-store";
import type {
  AnnexUserRole,
  SettingsUserFormValues,
  SettingsUserRecord,
} from "@/types/settings";
import { useLocale } from "@/providers/locale-provider";

const EMPTY_FORM: SettingsUserFormValues = {
  email: "",
  nameEn: "",
  nameAr: "",
  role: "readonly",
  status: "active",
  phone: "",
};

function UsersInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const hydrated = useUsersSettingsHydrated();
  const users = useSettingsUsers();
  const persona = useDemoPersona();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SettingsUserRecord | null>(null);
  const [form, setForm] = useState<SettingsUserFormValues>(EMPTY_FORM);
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.email, u.nameEn, u.nameAr, u.role, u.phone]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [users, query]);

  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setError("");
    setOpen(true);
  }

  function openEdit(user: SettingsUserRecord) {
    setEditing(user);
    setForm({
      email: user.email,
      nameEn: user.nameEn,
      nameAr: user.nameAr,
      role: user.role,
      status: user.status,
      phone: user.phone,
    });
    setError("");
    setOpen(true);
  }

  function save() {
    try {
      if (!form.email.trim() || !form.nameEn.trim() || !form.nameAr.trim()) {
        setError(to(locale, "ops.required"));
        return;
      }
      if (editing) updateSettingsUser(editing.id, form);
      else createSettingsUser(form);
      toast.push(ts(locale, "set.users.saved"));
      setOpen(false);
    } catch (err) {
      if (err instanceof SettingsUserError && err.code === "duplicate-email") {
        setError(ts(locale, "set.users.duplicateEmail"));
      } else {
        setError(to(locale, "ops.saveError"));
      }
    }
  }

  function toggleStatus(user: SettingsUserRecord) {
    try {
      const next = user.status === "active" ? "disabled" : "active";
      setSettingsUserStatus(user.id, next);
      toast.push(ts(locale, "set.users.saved"));
    } catch (err) {
      if (err instanceof SettingsUserError && err.code === "immutable-demo") {
        toast.push(ts(locale, "set.users.cannotDisableDemo"), "error");
      }
    }
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{ts(locale, "set.users.title")}</h1>
          <p className="mt-1 max-w-2xl text-[12px] text-[var(--am-text-secondary)]">
            {ts(locale, "set.users.hint")}
          </p>
          <p className="mt-1 text-[11px] text-[var(--am-text-tertiary)]">
            {ts(locale, "set.users.syncNote")}
          </p>
        </div>
        <button
          type="button"
          className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] bg-[var(--am-interaction)] px-3 text-[12.5px] font-semibold text-white"
          onClick={openCreate}
        >
          <Plus className="size-3.5" aria-hidden />
          {ts(locale, "set.users.add")}
        </button>
      </div>

      <PageSurface fill={false} className="p-4">
        <label className="flex max-w-md flex-col gap-1">
          <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {locale === "ar"
              ? "معاينة الدور (تصفية القائمة فقط — ليست صلاحيات خادم)"
              : "Demo persona (nav filter only — not server authz)"}
          </span>
          <SearchableEntitySelect
            className={inputClass}
            label={
              locale === "ar"
                ? "معاينة الدور (تصفية القائمة فقط — ليست صلاحيات خادم)"
                : "Demo persona (nav filter only — not server authz)"
            }
            value={persona}
            options={[
              {
                id: "all",
                label: locale === "ar" ? "عرض الكل" : "Show all",
              },
              ...ANNEX_USER_ROLES.map((role) => ({
                id: role,
                label: tsRole(locale, role),
              })),
            ]}
            onChange={(id) => {
              setDemoPersona(id as DemoPersonaId);
              toast.push(
                locale === "ar"
                  ? "تم تحديث معاينة الدور"
                  : "Demo persona updated",
              );
            }}
          />
        </label>
      </PageSurface>
      <PageSurface fill={false} className="overflow-hidden">
        <div className="border-b border-[var(--am-border-subtle)] p-3">
          <input
            className={inputClass}
            placeholder={to(locale, "ops.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {!hydrated ? (
          <p className="p-4 text-[13px] text-[var(--am-text-secondary)]">
            {to(locale, "ops.loading")}
          </p>
        ) : filtered.length === 0 ? (
          <p className="p-4 text-[13px] text-[var(--am-text-secondary)]">
            {ts(locale, "set.users.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="am-table w-full min-w-[720px] text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--am-border-default)] text-[var(--am-text-secondary)]">
                  <th className="px-3 py-2 text-start font-semibold">
                    {ts(locale, "set.users.email")}
                  </th>
                  <th className="px-3 py-2 text-start font-semibold">
                    {ts(locale, "set.users.nameEn")}
                  </th>
                  <th className="px-3 py-2 text-start font-semibold">
                    {ts(locale, "set.users.role")}
                  </th>
                  <th className="px-3 py-2 text-start font-semibold">
                    {ts(locale, "set.users.status")}
                  </th>
                  <th className="px-3 py-2 text-start font-semibold">
                    {ts(locale, "set.users.pendingSync")}
                  </th>
                  <th className="px-3 py-2 text-end font-semibold">
                    {to(locale, "ops.actions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((user) => (
                  <tr
                    key={user.id}
                    className="border-b border-[var(--am-border-subtle)]"
                  >
                    <td className="px-3 py-2" dir="ltr">
                      {user.email}
                    </td>
                    <td className="px-3 py-2">
                      {locale === "ar" ? user.nameAr : user.nameEn}
                    </td>
                    <td className="px-3 py-2">{tsRole(locale, user.role)}</td>
                    <td className="px-3 py-2">
                      <StatusBadge
                        tone={
                          user.status === "active" ? "approved" : "inventory"
                        }
                        label={
                          user.status === "active"
                            ? to(locale, "ops.status.active")
                            : to(locale, "ops.status.inactive")
                        }
                      />
                    </td>
                    <td className="px-3 py-2">
                      {user.pendingServerSync ? (
                        <StatusBadge tone="pending" label={ts(locale, "set.users.browserLocal")} />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2 text-end">
                      <div className="inline-flex gap-1">
                        <button
                          type="button"
                          className="am-focus-ring rounded-[var(--am-radius-sm)] px-2 py-1 text-[12px] font-semibold text-[var(--am-interaction)]"
                          onClick={() => openEdit(user)}
                        >
                          {to(locale, "ops.edit")}
                        </button>
                        <button
                          type="button"
                          className="am-focus-ring rounded-[var(--am-radius-sm)] px-2 py-1 text-[12px] font-semibold"
                          onClick={() => toggleStatus(user)}
                        >
                          {user.status === "active"
                            ? to(locale, "ops.status.inactive")
                            : to(locale, "ops.status.active")}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PageSurface>

      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        title={
          editing
            ? `${to(locale, "ops.edit")} — ${ts(locale, "set.users.title")}`
            : ts(locale, "set.users.add")
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["email", "set.users.email"],
              ["phone", "set.users.phone"],
              ["nameEn", "set.users.nameEn"],
              ["nameAr", "set.users.nameAr"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {ts(locale, label)}
              </span>
              <input
                className={inputClass}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            </label>
          ))}
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
              {ts(locale, "set.users.role")}
            </span>
            <SearchableEntitySelect
              className={inputClass}
              label={ts(locale, "set.users.role")}
              value={form.role}
              options={ANNEX_USER_ROLES.map((role) => ({
                id: role,
                label: tsRole(locale, role),
              }))}
              onChange={(id) =>
                setForm({ ...form, role: id as AnnexUserRole })
              }
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
              {ts(locale, "set.users.status")}
            </span>
            <SearchableEntitySelect
              className={inputClass}
              label={ts(locale, "set.users.status")}
              value={form.status}
              options={[
                { id: "active", label: to(locale, "ops.status.active") },
                { id: "disabled", label: to(locale, "ops.status.inactive") },
              ]}
              onChange={(id) =>
                setForm({
                  ...form,
                  status: id as SettingsUserRecord["status"],
                })
              }
            />
          </label>
        </div>
        {error ? (
          <p className="mt-2 text-[12px] text-[var(--am-danger)]">{error}</p>
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
            onClick={() => setOpen(false)}
          >
            {to(locale, "ops.cancel")}
          </button>
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-interaction)] px-4 text-[12.5px] font-semibold text-white"
            onClick={save}
          >
            {to(locale, "ops.save")}
          </button>
        </div>
      </ModalDialog>
    </PageFrame>
  );
}

export function UsersSettingsWorkspace() {
  return (
    <ToastProvider>
      <UsersInner />
    </ToastProvider>
  );
}