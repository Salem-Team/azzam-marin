/**
 * System Settings selectors + validation (Annex 01 §2 المستخدمون والصلاحيات,
 * §التكامل مع الأجهزة, §النسخ الاحتياطي, §اللغات; Annex 02 Module 12 CVP).
 *
 * Pure functions shared by the settings pages and their tests.
 */

import { NAVIGATION_GROUPS } from "@/config/navigation";
import {
  COST_VISIBILITY_CLASSES,
  DEFAULT_COST_VISIBILITY_BY_ROLE,
  type CostVisibilityClass,
  type CostVisibilityPrefs,
} from "@/lib/cost-visibility";
import type { ClientActivityEvent } from "@/lib/client-activity-store";
import type { NavGroupId, NavItemId } from "@/types/navigation";
import type {
  AnnexUserRole,
  CompanySettingsRecord,
  DocumentNumberKind,
  DocumentSequenceConfig,
  SettingsUserFormValues,
  SettingsUserRecord,
} from "@/types/settings";

export const SETTINGS_ROLES: readonly AnnexUserRole[] = [
  "admin",
  "warehouse_manager",
  "warehouse_employee",
  "sales",
  "accounts",
  "purchasing",
  "readonly",
];

/* ─────────────────────────── Users ─────────────────────────── */

export type UserField = "email" | "nameEn" | "nameAr" | "phone";
export type UserFieldError = "required" | "email" | "duplicate" | "arabic" | "phone" | "tooLong";
export type UserFieldErrors = Partial<Record<UserField, UserFieldError>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ARABIC_RE = /[؀-ۿ]/;
const PHONE_RE = /^\+?[0-9][0-9\s-]{6,18}$/;

export function validateUserForm(
  values: SettingsUserFormValues,
  users: readonly SettingsUserRecord[],
  editingId?: string | null,
): UserFieldErrors {
  const e: UserFieldErrors = {};
  const email = values.email.trim().toLowerCase();
  if (!email) e.email = "required";
  else if (!EMAIL_RE.test(email)) e.email = "email";
  else if (users.some((u) => u.id !== editingId && u.email === email)) e.email = "duplicate";
  if (!values.nameEn.trim()) e.nameEn = "required";
  else if (values.nameEn.trim().length > 80) e.nameEn = "tooLong";
  if (!values.nameAr.trim()) e.nameAr = "required";
  else if (!ARABIC_RE.test(values.nameAr)) e.nameAr = "arabic";
  else if (values.nameAr.trim().length > 80) e.nameAr = "tooLong";
  if (values.phone.trim() && !PHONE_RE.test(values.phone.trim())) e.phone = "phone";
  return e;
}

export interface RoleAccessGroup {
  groupId: NavGroupId;
  labelKey: `nav.group.${NavGroupId}`;
  items: { id: NavItemId; labelKey: `nav.item.${NavItemId}`; href: string; allowed: boolean }[];
  allowed: number;
}

export interface RoleAccess {
  groups: RoleAccessGroup[];
  allowed: number;
  total: number;
  fullAccess: boolean;
}

/** Which screens a role reaches, grouped like the sidebar (frontend preview, not server AuthZ). */
export function buildRoleAccess(keys: readonly string[] | null): RoleAccess {
  const set = keys ? new Set(keys) : null;
  const groups: RoleAccessGroup[] = NAVIGATION_GROUPS.map((g) => {
    const items = g.items
      .filter((i) => !i.retired)
      .map((i) => ({
        id: i.id,
        labelKey: i.labelKey,
        href: i.href,
        allowed: !set || !i.permissionKey || set.has(i.permissionKey),
      }));
    return { groupId: g.id, labelKey: g.labelKey, items, allowed: items.filter((i) => i.allowed).length };
  });
  const total = groups.reduce((s, g) => s + g.items.length, 0);
  const allowed = groups.reduce((s, g) => s + g.allowed, 0);
  return { groups, allowed, total, fullAccess: set === null };
}

export interface UsersHubReport {
  totals: { users: number; active: number; disabled: number; admins: number; rolesInUse: number; pendingSync: number };
  byRole: Record<AnnexUserRole, { total: number; active: number }>;
  /** Activity rows performed by — or about — each user id. */
  activityByUser: Map<string, { performed: number; lastAt: string | null }>;
  userEvents: ClientActivityEvent[];
}

export function buildUsersHub(users: readonly SettingsUserRecord[], activity: readonly ClientActivityEvent[]): UsersHubReport {
  const byRole = Object.fromEntries(SETTINGS_ROLES.map((r) => [r, { total: 0, active: 0 }])) as UsersHubReport["byRole"];
  for (const u of users) {
    byRole[u.role].total += 1;
    if (u.status === "active") byRole[u.role].active += 1;
  }
  const activityByUser = new Map<string, { performed: number; lastAt: string | null }>();
  for (const u of users) activityByUser.set(u.id, { performed: 0, lastAt: null });
  for (const e of activity) {
    const a = activityByUser.get(e.actorUserId);
    if (!a) continue;
    a.performed += 1;
    if (!a.lastAt || e.createdAt > a.lastAt) a.lastAt = e.createdAt;
  }
  return {
    totals: {
      users: users.length,
      active: users.filter((u) => u.status === "active").length,
      disabled: users.filter((u) => u.status !== "active").length,
      admins: users.filter((u) => u.role === "admin" && u.status === "active").length,
      rolesInUse: SETTINGS_ROLES.filter((r) => byRole[r].total > 0).length,
      pendingSync: users.filter((u) => u.pendingServerSync).length,
    },
    byRole,
    activityByUser,
    userEvents: activity.filter((e) => e.entityType === "user").slice(0, 8),
  };
}

/* ─────────────────────────── Cost visibility ─────────────────────────── */

export type CostMatrix = Record<AnnexUserRole, Record<CostVisibilityClass, boolean>>;

export function resolveCostMatrix(prefs: CostVisibilityPrefs): CostMatrix {
  const out = {} as CostMatrix;
  for (const role of SETTINGS_ROLES) {
    const base = { ...DEFAULT_COST_VISIBILITY_BY_ROLE[role] };
    const o = prefs.byRole[role] ?? {};
    for (const c of COST_VISIBILITY_CLASSES) if (o[c] !== undefined) base[c] = o[c]!;
    out[role] = base;
  }
  return out;
}

export function costMatrixSummary(matrix: CostMatrix) {
  let visible = 0;
  let hidden = 0;
  let overrides = 0;
  const byClass = Object.fromEntries(COST_VISIBILITY_CLASSES.map((c) => [c, 0])) as Record<CostVisibilityClass, number>;
  for (const role of SETTINGS_ROLES) {
    for (const c of COST_VISIBILITY_CLASSES) {
      const v = matrix[role][c];
      if (v) {
        visible += 1;
        byClass[c] += 1;
      } else hidden += 1;
      if (v !== DEFAULT_COST_VISIBILITY_BY_ROLE[role][c]) overrides += 1;
    }
  }
  return { visible, hidden, overrides, byClass, cells: visible + hidden };
}

/** Changes between two matrices, for the save confirmation and the audit log. */
export function costMatrixDiff(before: CostMatrix, after: CostMatrix) {
  const changes: { role: AnnexUserRole; costClass: CostVisibilityClass; from: boolean; to: boolean }[] = [];
  for (const role of SETTINGS_ROLES) {
    for (const c of COST_VISIBILITY_CLASSES) {
      if (before[role][c] !== after[role][c]) changes.push({ role, costClass: c, from: before[role][c], to: after[role][c] });
    }
  }
  return changes;
}

/** Admin keeps every class — locking it out would hide costs from the only role that can restore them. */
export function isLockedCostCell(role: AnnexUserRole): boolean {
  return role === "admin";
}

/* ─────────────────────────── Company ─────────────────────────── */

export type CompanyField = "nameEn" | "nameAr" | "addressEn" | "addressAr" | "phone" | "email" | "taxId";
export const COMPANY_FIELDS: readonly CompanyField[] = ["nameEn", "nameAr", "addressEn", "addressAr", "phone", "email", "taxId"];

export function companyCompleteness(c: Pick<CompanySettingsRecord, CompanyField>) {
  const missing = COMPANY_FIELDS.filter((f) => !c[f].trim());
  const filled = COMPANY_FIELDS.length - missing.length;
  return { filled, total: COMPANY_FIELDS.length, pct: Math.round((filled / COMPANY_FIELDS.length) * 100), missing };
}

export function validateCompany(c: Pick<CompanySettingsRecord, CompanyField>): Partial<Record<CompanyField, UserFieldError>> {
  const e: Partial<Record<CompanyField, UserFieldError>> = {};
  if (!c.nameEn.trim()) e.nameEn = "required";
  if (!c.nameAr.trim()) e.nameAr = "required";
  else if (!ARABIC_RE.test(c.nameAr)) e.nameAr = "arabic";
  if (c.email.trim() && !EMAIL_RE.test(c.email.trim())) e.email = "email";
  if (c.phone.trim() && !PHONE_RE.test(c.phone.trim())) e.phone = "phone";
  for (const f of COMPANY_FIELDS) if (!e[f] && c[f].length > 200) e[f] = "tooLong";
  return e;
}

/* ─────────────────────────── Document numbering ─────────────────────────── */

/** Kinds whose documents actually draw their number from this setting today. */
export const NUMBERING_CONNECTED: ReadonlySet<DocumentNumberKind> = new Set(["purchase_order", "goods_receipt"]);

export type SequenceError = "prefixRequired" | "prefixFormat" | "prefixDuplicate" | "nextInvalid" | "padInvalid" | "overflow";

export function formatSequenceNumber(c: Pick<DocumentSequenceConfig, "prefix" | "nextSequence" | "padLength">, year = new Date().getFullYear()): string {
  return `${c.prefix.trim().toUpperCase()}-${String(Math.max(1, Math.floor(c.nextSequence))).padStart(c.padLength, "0")}-${year}`;
}

export function validateSequence(c: DocumentSequenceConfig, all: readonly DocumentSequenceConfig[]): SequenceError[] {
  const errs: SequenceError[] = [];
  const prefix = c.prefix.trim().toUpperCase();
  if (!prefix) errs.push("prefixRequired");
  else if (!/^[A-Z][A-Z0-9]{0,5}$/.test(prefix)) errs.push("prefixFormat");
  else if (all.some((o) => o.kind !== c.kind && o.prefix.trim().toUpperCase() === prefix)) errs.push("prefixDuplicate");
  if (!Number.isInteger(c.nextSequence) || c.nextSequence < 1 || c.nextSequence > 99_999_999) errs.push("nextInvalid");
  if (!Number.isInteger(c.padLength) || c.padLength < 3 || c.padLength > 8) errs.push("padInvalid");
  else if (String(c.nextSequence).length > c.padLength) errs.push("overflow");
  return errs;
}

/** Lowering the next number can re-issue numbers already used. */
export function sequenceLowered(before: DocumentSequenceConfig | undefined, after: DocumentSequenceConfig): boolean {
  return Boolean(before && after.nextSequence < before.nextSequence);
}

/** Remaining numbers before the padded width overflows. */
export function sequenceHeadroom(c: Pick<DocumentSequenceConfig, "nextSequence" | "padLength">): number {
  return Math.max(0, 10 ** c.padLength - c.nextSequence);
}

/* ─────────────────────────── Languages ─────────────────────────── */

export function translationCoverage(en: Record<string, string>, ar: Record<string, string>) {
  const keys = Object.keys(en);
  const translated = keys.filter((k) => typeof ar[k] === "string" && ar[k]!.trim() && ar[k] !== en[k]).length;
  const missing = keys.filter((k) => !(typeof ar[k] === "string" && ar[k]!.trim())).length;
  return { keys: keys.length, translated, missing, pct: keys.length ? Math.round((translated / keys.length) * 100) : 0 };
}

/* ─────────────────────────── Activity helpers ─────────────────────────── */

export function settingsEvents(activity: readonly ClientActivityEvent[], entityTypes: readonly string[], limit = 8): ClientActivityEvent[] {
  const set = new Set(entityTypes);
  return activity.filter((e) => set.has(e.entityType)).slice(0, limit);
}
