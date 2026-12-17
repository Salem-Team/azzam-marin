import { MOCK_USER } from "@/config/mock-shell";
import { tsRole } from "@/i18n/settings";
import type { Locale } from "@/types/i18n";
import type { AnnexUserRole } from "@/types/settings";

/**
 * Signed-in user on the offline install (TA-SEC-01), set by LocalDbGate from
 * /api/auth/me. Elsewhere (hosted demo) it stays null and the shell keeps the demo user.
 */
export interface SessionUser {
  id: string;
  nameEn: string;
  nameAr: string;
  role: AnnexUserRole;
}

let current: SessionUser | null = null;
const listeners = new Set<() => void>();

export function setSessionUser(user: SessionUser | null): void {
  current = user;
  for (const l of listeners) l();
}

export function getSessionUser(): SessionUser | null {
  return current;
}

export function subscribeSessionUser(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "?";
}

export interface ShellIdentity {
  name: string;
  role: string;
  initials: string;
  email: string | null;
  /** True for the real signed-in user; false for the demo shell user. */
  signedIn: boolean;
}

export function shellIdentity(user: SessionUser | null, locale: Locale): ShellIdentity {
  if (!user) {
    return {
      name: locale === "ar" ? MOCK_USER.nameAr : MOCK_USER.name,
      role: locale === "ar" ? MOCK_USER.roleAr : MOCK_USER.role,
      initials: MOCK_USER.initials,
      email: MOCK_USER.email,
      signedIn: false,
    };
  }
  const name = (locale === "ar" ? user.nameAr || user.nameEn : user.nameEn || user.nameAr) || user.id;
  return {
    name,
    role: tsRole(locale, user.role),
    initials: initialsOf(user.nameEn || user.nameAr || user.id),
    email: null,
    signedIn: true,
  };
}

/** Ends the session and returns to the sign-in page (a full load clears every in-memory store). */
export async function signOut(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops every in-memory store of the old session
  window.location.href = "/login";
}
