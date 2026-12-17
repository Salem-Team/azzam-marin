"use client";

import { KeyRound } from "lucide-react";
import { useState, type FormEvent } from "react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { logClientActivity } from "@/lib/log-client-activity";
import { useLocale } from "@/providers/locale-provider";

/** Offline install (TA-SEC-01): an administrator sets a user's sign-in password. */

const COPY = {
  en: {
    title: "Set password",
    password: "New password",
    confirm: "Confirm password",
    save: "Save password",
    cancel: "Cancel",
    mismatch: "The passwords do not match.",
    weak: "Use at least 6 characters.",
    failed: "The password was not saved.",
    saved: "Password saved. The user signs in with it from now on.",
  },
  ar: {
    title: "تعيين كلمة السر",
    password: "كلمة السر الجديدة",
    confirm: "تأكيد كلمة السر",
    save: "حفظ كلمة السر",
    cancel: "إلغاء",
    mismatch: "كلمتا السر غير متطابقتين.",
    weak: "استخدم 6 أحرف على الأقل.",
    failed: "لم تُحفظ كلمة السر.",
    saved: "تم حفظ كلمة السر. المستخدم يدخل بيها من دلوقتي.",
  },
} as const;

const FIELD =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] text-[var(--am-text-primary)]";

export function UserPasswordDialog({
  open,
  onClose,
  user,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  user: { id: string; nameEn: string; nameAr: string };
  onSaved: (message: string) => void;
}) {
  const { locale } = useLocale();
  const c = COPY[locale];
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function close() {
    setPassword("");
    setConfirm("");
    setError(null);
    onClose();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 6) return setError(c.weak);
    if (password !== confirm) return setError(c.mismatch);
    setBusy(true);
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: user.id, password }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(c.failed);
    logClientActivity({
      entityType: "user",
      entityId: user.id,
      action: "update",
      summaryEn: `Sign-in password set for ${user.nameEn || user.nameAr}`,
      summaryAr: `تعيين كلمة سر الدخول لـ ${user.nameAr || user.nameEn}`,
    });
    onSaved(c.saved);
    close();
  }

  return (
    <ModalDialog
      open={open}
      onClose={close}
      size="md"
      title={c.title}
      icon={<KeyRound className="size-4" aria-hidden />}
      footer={
        <>
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={close} disabled={busy}>
            {c.cancel}
          </button>
          <button type="submit" form="user-password-form" className="am-btn am-btn--primary am-focus-ring" disabled={busy}>
            {c.save}
          </button>
        </>
      }
    >
      <form id="user-password-form" onSubmit={submit} className="space-y-3">
        <label className="block space-y-1.5">
          <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{c.password}</span>
          <input type="password" autoComplete="new-password" className={FIELD} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{c.confirm}</span>
          <input type="password" autoComplete="new-password" className={FIELD} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        </label>
        {error ? (
          <p role="alert" className="text-[12px] font-semibold text-[var(--am-state-danger)]">
            {error}
          </p>
        ) : null}
      </form>
    </ModalDialog>
  );
}
