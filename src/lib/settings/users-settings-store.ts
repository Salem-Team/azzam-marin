"use client";

import { useSyncExternalStore } from "react";

import { DEMO_SESSION_USER_ID } from "@/lib/activity-actor";
import {
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  loadStoredObject,
  nowIso,
  saveJsonRecords,
  saveStoredObject,
} from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type {
  AnnexUserRole,
  SettingsUserFormValues,
  SettingsUserRecord,
  UserSyncMetadata,
} from "@/types/settings";

const STORAGE_KEY = "azzam-marine:settings:users:v1";
const META_KEY = "azzam-marine:settings:users:sync-meta:v1";

const INITIAL_USERS: SettingsUserRecord[] = [
  {
    id: DEMO_SESSION_USER_ID,
    email: "ahmed.azzam@azzammarine.local",
    nameEn: "Ahmed Azzam",
    nameAr: "أحمد عزام",
    role: "admin",
    status: "active",
    phone: "",
    serverUserId: null,
    pendingServerSync: false,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: "user-sara-warehouse",
    email: "sara.h@azzammarine.local",
    nameEn: "Sara Hassan",
    nameAr: "سارة حسن",
    role: "warehouse_manager",
    status: "active",
    phone: "+20 100 111 2222",
    serverUserId: null,
    pendingServerSync: true,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: "user-omar-sales",
    email: "omar.s@azzammarine.local",
    nameEn: "Omar Saleh",
    nameAr: "عمر صالح",
    role: "sales",
    status: "active",
    phone: "",
    serverUserId: null,
    pendingServerSync: true,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
];

let users: readonly SettingsUserRecord[] = INITIAL_USERS.map(normalizeUser);
let syncMeta: UserSyncMetadata = {
  schemaVersion: 1,
  lastExportAt: null,
  serverBaseUrl: null,
};
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function isUser(v: unknown): v is SettingsUserRecord {
  if (!v || typeof v !== "object") return false;
  const r = v as SettingsUserRecord;
  return typeof r.id === "string" && typeof r.email === "string";
}

function normalizeUser(raw: SettingsUserRecord): SettingsUserRecord {
  return {
    id: raw.id,
    email: raw.email.trim().toLowerCase(),
    nameEn: raw.nameEn.trim() || raw.nameAr.trim(),
    nameAr: raw.nameAr.trim(),
    role: raw.role,
    status: raw.status === "disabled" ? "disabled" : "active",
    phone: raw.phone.trim(),
    serverUserId: raw.serverUserId ?? null,
    pendingServerSync: Boolean(raw.pendingServerSync),
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, users, normalizeUser);
  saveStoredObject(META_KEY, syncMeta);
}

function loadMeta() {
  // DI-N1: guarded load (an unreadable payload is kept aside, not overwritten).
  const meta = loadStoredObject(META_KEY, (v): UserSyncMetadata | null =>
    (v as UserSyncMetadata | null)?.schemaVersion === 1 ? (v as UserSyncMetadata) : null,
  );
  if (meta) syncMeta = meta;
}

export function hydrateUsersSettings(): void {
  if (hydrated) return;
  const stored = loadJsonRecords(STORAGE_KEY, isUser, normalizeUser);
  users = stored ?? INITIAL_USERS.map(normalizeUser);
  loadMeta();
  hydrated = true;
  emit();
}

export function useUsersSettingsHydrated(): boolean {
  hydrateUsersSettings();
  return useSyncExternalStore(
    subscribe,
    () => hydrated,
    () => false,
  );
}

export function useSettingsUsers(): readonly SettingsUserRecord[] {
  hydrateUsersSettings();
  return useSyncExternalStore(subscribe, () => users, () => INITIAL_USERS);
}

export function listSettingsUsers(): readonly SettingsUserRecord[] {
  hydrateUsersSettings();
  return users;
}

export function getUserSyncMetadata(): UserSyncMetadata {
  hydrateUsersSettings();
  return syncMeta;
}

export function markUsersPendingServerSync(): void {
  hydrateUsersSettings();
  syncMeta = { ...syncMeta, lastExportAt: nowIso() };
  users = users.map((u) =>
    u.id === DEMO_SESSION_USER_ID
      ? u
      : { ...u, pendingServerSync: true, updatedAt: nowIso() },
  );
  persist();
  emit();
}

export class SettingsUserError extends Error {
  constructor(readonly code: "duplicate-email" | "not-found" | "immutable-demo" | "last-admin") {
    super(code);
    this.name = "SettingsUserError";
  }
}

export function createSettingsUser(values: SettingsUserFormValues): SettingsUserRecord {
  hydrateUsersSettings();
  const email = values.email.trim().toLowerCase();
  if (users.some((u) => u.email === email)) {
    throw new SettingsUserError("duplicate-email");
  }
  const stamp = nowIso();
  const record = normalizeUser({
    id: generatePrefixedId(
      "user",
      users.map((u) => u.id),
    ),
    email,
    nameEn: values.nameEn.trim() || values.nameAr,
    nameAr: values.nameAr,
    role: values.role,
    status: values.status,
    phone: values.phone,
    serverUserId: null,
    pendingServerSync: true,
    createdAt: stamp,
    updatedAt: stamp,
  });
  users = [record, ...users];
  persist();
  emit();
  logClientActivity({
    entityType: "user",
    entityId: record.id,
    action: "create",
    summaryEn: `Created user ${record.nameEn} (${record.role})`,
    summaryAr: `إنشاء مستخدم ${record.nameAr} (${record.role})`,
  });
  return record;
}

export function updateSettingsUser(
  id: string,
  values: SettingsUserFormValues,
): SettingsUserRecord {
  hydrateUsersSettings();
  const existing = users.find((u) => u.id === id);
  if (!existing) throw new SettingsUserError("not-found");
  const email = values.email.trim().toLowerCase();
  if (users.some((u) => u.id !== id && u.email === email)) {
    throw new SettingsUserError("duplicate-email");
  }
  if (id === DEMO_SESSION_USER_ID && (values.role !== "admin" || values.status !== "active")) {
    throw new SettingsUserError("immutable-demo");
  }
  const remainingAdmins = users.filter((u) => u.id !== id && u.role === "admin" && u.status === "active").length;
  if (existing.role === "admin" && existing.status === "active" && (values.role !== "admin" || values.status !== "active") && remainingAdmins === 0) {
    throw new SettingsUserError("last-admin");
  }
  const next = normalizeUser({
    ...existing,
    ...values,
    email,
    pendingServerSync: true,
    updatedAt: nowIso(),
  });
  users = users.map((u) => (u.id === id ? next : u));
  persist();
  emit();
  const fields = (["email", "nameEn", "nameAr", "role", "status", "phone"] as const).filter((k) => existing[k] !== next[k]);
  logClientActivity({
    entityType: "user",
    entityId: id,
    action: "update",
    summaryEn: `Updated user ${next.nameEn}${existing.role !== next.role ? ` — role ${existing.role} → ${next.role}` : ""}`,
    summaryAr: `تحديث المستخدم ${next.nameAr}${existing.role !== next.role ? ` — الدور ${existing.role} ← ${next.role}` : ""}`,
    detailBefore: fields.length ? JSON.stringify(Object.fromEntries(fields.map((f) => [f, existing[f]]))) : null,
    detailAfter: fields.length ? JSON.stringify(Object.fromEntries(fields.map((f) => [f, next[f]]))) : null,
  });
  return next;
}

export function setSettingsUserStatus(
  id: string,
  status: SettingsUserRecord["status"],
): void {
  if (id === DEMO_SESSION_USER_ID && status === "disabled") {
    throw new SettingsUserError("immutable-demo");
  }
  hydrateUsersSettings();
  const existing = users.find((u) => u.id === id);
  if (!existing) throw new SettingsUserError("not-found");
  if (
    status === "disabled" &&
    existing.role === "admin" &&
    !users.some((u) => u.id !== id && u.role === "admin" && u.status === "active")
  ) {
    throw new SettingsUserError("last-admin");
  }
  const next = normalizeUser({
    ...existing,
    status,
    pendingServerSync: true,
    updatedAt: nowIso(),
  });
  users = users.map((u) => (u.id === id ? next : u));
  persist();
  emit();
  logClientActivity({
    entityType: "user",
    entityId: id,
    action: status === "active" ? "activate" : "disable",
    summaryEn: `${status === "active" ? "Activated" : "Disabled"} user ${next.nameEn}`,
    summaryAr: `${status === "active" ? "تفعيل" : "تعطيل"} المستخدم ${next.nameAr}`,
    detailBefore: JSON.stringify({ status: existing.status }),
    detailAfter: JSON.stringify({ status }),
  });
}

export const ANNEX_USER_ROLES: readonly AnnexUserRole[] = [
  "admin",
  "warehouse_manager",
  "warehouse_employee",
  "sales",
  "accounts",
  "purchasing",
  "readonly",
] as const;

export function __resetUsersSettingsForTests(): void {
  users = INITIAL_USERS.map(normalizeUser);
  syncMeta = { schemaVersion: 1, lastExportAt: null, serverBaseUrl: null };
  hydrated = false;
  const storage = getBrowserLocalStorage();
  storage?.removeItem(STORAGE_KEY);
  storage?.removeItem(META_KEY);
  emit();
}