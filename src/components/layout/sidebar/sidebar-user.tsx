"use client";

import { LogOut } from "lucide-react";

import { MOCK_USER } from "@/config/mock-shell";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";
import { useShell } from "@/providers/shell-provider";
import { useToast } from "@/components/ui/toast";

interface SidebarUserProps {
  forceExpanded?: boolean;
}

export function SidebarUser({ forceExpanded = false }: SidebarUserProps) {
  const { locale, t } = useLocale();
  const { collapsed } = useShell();
  const { push } = useToast();
  const isCompact = collapsed && !forceExpanded;
  const displayName = locale === "ar" ? MOCK_USER.nameAr : MOCK_USER.name;
  const displayRole = locale === "ar" ? MOCK_USER.roleAr : MOCK_USER.role;

  return (
    <div className="relative z-[1] shrink-0 space-y-1 border-t border-[var(--am-border-on-navy)] p-1.5">
      <div
        className={cn(
          "flex items-center rounded-[8px] bg-[var(--am-surface-nav-hover)]",
          isCompact
            ? "justify-center p-1.5"
            : "gap-2 px-2 py-1.5",
        )}
      >
        <span
          className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-700)] text-[12px] font-semibold tracking-wide text-[var(--am-text-on-navy)]"
          aria-hidden
        >
          {MOCK_USER.initials}
        </span>
        {!isCompact ? (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-[var(--am-text-on-navy)]">
              {displayName}
            </p>
            <p className="truncate text-[12px] text-[var(--am-text-on-navy-subtle)]">
              {displayRole}
            </p>
          </div>
        ) : (
          <span className="sr-only">
            {displayName} — {displayRole}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => push(t("shell.user.mockNote"), "info")}
        className={cn(
          "flex w-full items-center rounded-[8px] outline-none am-transition-colors",
          "text-[var(--am-brand-accent)] hover:bg-[rgba(214,47,59,0.12)]",
          "focus-visible:ring-2 focus-visible:ring-[var(--am-brand-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--am-navy-950)]",
          isCompact
            ? "justify-center p-1.5"
            : "gap-2 px-2 py-1.5",
        )}
        aria-label={t("shell.user.signOut")}
      >
        <LogOut className="size-3.5 shrink-0 stroke-[1.75]" aria-hidden />
        {!isCompact ? (
          <span className="min-w-0 flex-1 truncate text-start text-[13px] font-semibold">
            {t("shell.user.signOut")}
          </span>
        ) : null}
      </button>
    </div>
  );
}
