import { DEMO_SESSION_USER_ID } from "@/lib/activity-actor";
import {
  countPasswords,
  getPasswordHash,
  readKey,
  setPasswordHash,
} from "@/lib/server/local-db";
import { hashPassword, verifyPassword } from "@/lib/server/password";
import type { AnnexUserRole } from "@/types/settings";

/** Sign-in for the offline install (TA-SEC-01). Users are the Settings → Users records. */

export interface LoginUser {
  id: string;
  nameEn: string;
  nameAr: string;
  role: AnnexUserRole;
}

const USERS_KEY = "azzam-marine:settings:users:v1";
export const MIN_PASSWORD_LENGTH = 6;

/** Before Settings → Users is ever saved, the app shows its built-in administrator. */
const FALLBACK_ADMIN: LoginUser = {
  id: DEMO_SESSION_USER_ID,
  nameEn: "Ahmed Azzam",
  nameAr: "أحمد عزام",
  role: "admin",
};

export function listLoginUsers(): LoginUser[] {
  const raw = readKey(USERS_KEY);
  if (!raw) return [FALLBACK_ADMIN];
  try {
    const parsed = JSON.parse(raw) as { records?: unknown } | unknown[];
    const rows = (Array.isArray(parsed) ? parsed : (parsed as { records?: unknown }).records) as
      | Array<Record<string, unknown>>
      | undefined;
    if (!Array.isArray(rows)) return [FALLBACK_ADMIN];
    return rows
      .filter((r) => typeof r?.id === "string" && r.status === "active")
      .map((r) => ({
        id: String(r.id),
        nameEn: String(r.nameEn ?? ""),
        nameAr: String(r.nameAr ?? ""),
        role: (r.role as AnnexUserRole) ?? "readonly",
      }));
  } catch {
    // Unreadable users: only the built-in administrator can sign in to repair them.
    return [FALLBACK_ADMIN];
  }
}

export function findLoginUser(userId: string): LoginUser | null {
  return listLoginUsers().find((u) => u.id === userId) ?? null;
}

/** No password set yet: the first administrator to sign in chooses one. */
export function isFirstRunSetup(): boolean {
  return countPasswords() === 0;
}

export type SignInResult =
  | { ok: true; user: LoginUser }
  | { ok: false; error: "unknown-user" | "wrong-password" | "no-password" | "setup-admin-only" | "weak-password" };

export async function signIn(userId: string, password: string): Promise<SignInResult> {
  const user = findLoginUser(userId);
  if (!user) return { ok: false, error: "unknown-user" };
  if (isFirstRunSetup()) {
    if (user.role !== "admin") return { ok: false, error: "setup-admin-only" };
    if (password.length < MIN_PASSWORD_LENGTH) return { ok: false, error: "weak-password" };
    setPasswordHash(user.id, await hashPassword(password));
    return { ok: true, user };
  }
  const hash = getPasswordHash(user.id);
  if (!hash) return { ok: false, error: "no-password" };
  if (!(await verifyPassword(password, hash))) return { ok: false, error: "wrong-password" };
  return { ok: true, user };
}

export type SetPasswordResult = { ok: true } | { ok: false; error: "forbidden" | "unknown-user" | "weak-password" | "wrong-password" };

/** An administrator sets anyone's password; other users change only their own, with the current one. */
export async function setUserPassword(input: {
  actorId: string;
  userId: string;
  password: string;
  currentPassword?: string;
}): Promise<SetPasswordResult> {
  const actor = findLoginUser(input.actorId);
  const target = findLoginUser(input.userId);
  if (!actor) return { ok: false, error: "forbidden" };
  if (!target) return { ok: false, error: "unknown-user" };
  if (input.password.length < MIN_PASSWORD_LENGTH) return { ok: false, error: "weak-password" };
  if (actor.role !== "admin") {
    if (actor.id !== target.id) return { ok: false, error: "forbidden" };
    const hash = getPasswordHash(actor.id);
    if (!hash || !(await verifyPassword(input.currentPassword ?? "", hash))) {
      return { ok: false, error: "wrong-password" };
    }
  }
  setPasswordHash(target.id, await hashPassword(input.password));
  return { ok: true };
}

export function hasPassword(userId: string): boolean {
  return getPasswordHash(userId) !== null;
}
