"use client";

import Image from "next/image";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

import { tsRole } from "@/i18n/settings";
import {
  getLocaleServerSnapshot,
  getLocaleSnapshot,
  subscribePreferences,
} from "@/lib/preference-store";
import type { AnnexUserRole } from "@/types/settings";
import { localeDirection } from "@/types/i18n";

/** Offline install sign-in (TA-SEC-01). */

interface LoginUserRow {
  id: string;
  nameEn: string;
  nameAr: string;
  role: AnnexUserRole;
  hasPassword: boolean;
}

const COPY = {
  en: {
    title: "Sign in",
    setup: "First sign-in on this PC: choose the administrator password.",
    user: "User",
    password: "Password",
    confirm: "Confirm password",
    submit: "Sign in",
    show: "Show password",
    hide: "Hide password",
    arabicKeys: "The password has Arabic letters. If you meant English, switch the keyboard (Alt + Shift) and type it again.",
    busy: "Signing in…",
    mismatch: "The passwords do not match.",
    loadFailed: "The system is not responding. Reload the page.",
    errors: {
      "unknown-user": "This user is not active.",
      "wrong-password": "Wrong password.",
      "no-password": "No password set for this user. Ask the administrator.",
      "setup-admin-only": "The first sign-in must be by an administrator.",
      "weak-password": "Use at least 6 characters.",
      other: "Sign-in failed. Try again.",
    },
  },
  ar: {
    title: "تسجيل الدخول",
    setup: "أول دخول على هذا الجهاز: اختار كلمة سر لمدير النظام.",
    user: "المستخدم",
    password: "كلمة السر",
    confirm: "تأكيد كلمة السر",
    submit: "دخول",
    show: "إظهار كلمة السر",
    hide: "إخفاء كلمة السر",
    arabicKeys: "كلمة السر فيها حروف عربية. لو قصدك إنجليزي، غيّر لغة الكيبورد (Alt + Shift) واكتبها تاني.",
    busy: "جارٍ الدخول…",
    mismatch: "كلمتا السر غير متطابقتين.",
    loadFailed: "النظام لا يستجيب. أعد تحميل الصفحة.",
    errors: {
      "unknown-user": "هذا المستخدم غير نشط.",
      "wrong-password": "كلمة السر غير صحيحة.",
      "no-password": "لا توجد كلمة سر لهذا المستخدم. اطلبها من مدير النظام.",
      "setup-admin-only": "أول دخول لازم يكون بمدير النظام.",
      "weak-password": "استخدم 6 أحرف على الأقل.",
      other: "تعذّر الدخول. حاول مرة أخرى.",
    },
  },
} as const;

type ErrorCode = keyof (typeof COPY)["en"]["errors"];

/** Only same-site paths; never an absolute or protocol-relative URL. */
function safeNext(raw: string | null): string {
  return raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/login") ? raw : "/dashboard";
}

const FIELD =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2.5 text-[14px] text-[var(--am-text-primary)]";

export default function LoginPage() {
  const locale = useSyncExternalStore(subscribePreferences, getLocaleSnapshot, getLocaleServerSnapshot);
  const c = COPY[locale];
  const [users, setUsers] = useState<LoginUserRow[] | null>(null);
  const [setup, setSetup] = useState(false);
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // A password typed with the keyboard left on Arabic is saved in Arabic letters and later "never works".
  const arabicKeys = /[\u0600-\u06FF]/.test(password + confirm);

  useEffect(() => {
    fetch("/api/auth/users", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { setup: boolean; users: LoginUserRow[] }) => {
        const list = data.setup ? data.users.filter((u) => u.role === "admin") : data.users;
        setUsers(list);
        setSetup(data.setup);
        setUserId(list[0]?.id ?? "");
      })
      .catch(() => setError(COPY[getLocaleSnapshot()].loadFailed));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (setup && password !== confirm) {
      setError(c.mismatch);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, password }),
      });
      if (res.ok) {
        // Full load: the data gate starts again with the new session.
        window.location.href = safeNext(new URLSearchParams(window.location.search).get("next"));
        return;
      }
      const code = ((await res.json().catch(() => ({}))) as { error?: string }).error as ErrorCode | undefined;
      setError(c.errors[code && code in c.errors ? code : "other"]);
    } catch {
      setError(c.errors.other);
    }
    setBusy(false);
  }

  const name = (u: LoginUserRow) => (locale === "ar" ? u.nameAr || u.nameEn : u.nameEn || u.nameAr) || u.id;

  return (
    <main
      dir={localeDirection(locale)}
      className="flex min-h-dvh items-center justify-center bg-[var(--am-navy-950)] p-4"
    >
      <form
        onSubmit={onSubmit}
        className="w-full max-w-[380px] space-y-4 rounded-[var(--am-radius-lg)] bg-[var(--am-surface-raised)] p-6 shadow-[var(--am-shadow-lg)]"
      >
        <div className="flex flex-col items-center gap-3 pb-1">
          <Image src="/brand/azzam-marine-logo.png" alt="AZZAM MARINE" width={160} height={64} priority className="h-14 w-auto" />
          <h1 className="text-[18px] font-bold text-[var(--am-text-primary)]">{c.title}</h1>
        </div>

        {setup ? (
          <p className="rounded-[var(--am-radius-md)] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] text-[var(--am-text-primary)]">
            {c.setup}
          </p>
        ) : null}

        <label className="block space-y-1.5">
          <span className="text-[12.5px] font-semibold text-[var(--am-text-secondary)]">{c.user}</span>
          <select
            className={FIELD}
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            disabled={!users || busy}
            required
          >
            {(users ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {name(u)} — {tsRole(locale, u.role)}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-[12.5px] font-semibold text-[var(--am-text-secondary)]">{c.password}</span>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              className={`${FIELD} pe-10`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={setup ? "new-password" : "current-password"}
              autoFocus
              required
              disabled={busy}
            />
            <button
              type="button"
              className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? c.hide : c.show}
              aria-pressed={showPassword}
              title={showPassword ? c.hide : c.show}
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
        </label>

        {setup ? (
          <label className="block space-y-1.5">
            <span className="text-[12.5px] font-semibold text-[var(--am-text-secondary)]">{c.confirm}</span>
            <input
              type={showPassword ? "text" : "password"}
              className={FIELD}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
              disabled={busy}
            />
          </label>
        ) : null}

        {arabicKeys ? (
          <p
            role="status"
            className="rounded-[var(--am-radius-md)] border border-[var(--am-state-warning)] bg-[color-mix(in_srgb,var(--am-state-warning)_12%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-text-primary)]"
          >
            {c.arabicKeys}
          </p>
        ) : null}

        {error ? (
          <p role="alert" className="text-[12.5px] font-semibold text-[var(--am-state-danger)]">
            {error}
          </p>
        ) : null}

        <button type="submit" className="am-btn am-btn--primary w-full justify-center" disabled={busy || !userId}>
          <LogIn className="size-4" aria-hidden />
          {busy ? c.busy : c.submit}
        </button>
      </form>
    </main>
  );
}
