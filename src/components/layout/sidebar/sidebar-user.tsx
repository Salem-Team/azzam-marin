"use client";

import { LogOut } from "lucide-react";

import { cn } from "@/lib/cn";
import { shellIdentity, signOut } from "@/lib/session-user";
import { useSessionUser } from "@/lib/use-session-user";
import { useLocale } from "@/providers/locale-provider";
import { useShell } from "@/providers/shell-provider";
import { useToast } from "@/components/ui/toast";

interface SidebarUserProps {
  forceExpanded?: boolean;
}

/** Client-reference bottom rail: profile card + red logout. */
export function SidebarUser({ forceExpanded = false }: SidebarUserProps) {
  const { locale, t } = useLocale();
  const { collapsed } = useShell();
  const { push } = useToast();
  const isCompact = collapsed && !forceExpanded;
  const identity = shellIdentity(useSessionUser(), locale);
  const displayName = identity.name;
  const displayRole = identity.role;

  return (
    <div className="relative z-[1] shrink-0 space-y-1.5 border-t border-white/10 p-2">
      <div
        className={cn(
          "flex items-center rounded-[10px] border border-white/10 bg-[color-mix(in_srgb,var(--am-blue-700)_18%,var(--am-navy-950))]",
          isCompact ? "justify-center p-2" : "gap-2.5 px-2.5 py-2",
        )}
      >
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-700)] text-[12px] font-bold tracking-wide text-white shadow-[0_4px_12px_rgba(8,117,225,0.45)]"
          aria-hidden
        >
          {identity.initials}
        </span>
        {!isCompact ? (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-bold text-white">
              {displayName}
            </p>
            <p className="truncate text-[11.5px] text-white/65">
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
        onClick={() => (identity.signedIn ? void signOut() : push(t("shell.user.mockNote"), "info"))}
        className={cn(
          "flex w-full items-center rounded-[10px] outline-none am-transition-colors",
          "text-[var(--am-brand-accent)] hover:bg-[rgba(214,47,59,0.14)]",
          "focus-visible:ring-2 focus-visible:ring-[var(--am-brand-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--am-navy-950)]",
          isCompact ? "justify-center p-2" : "gap-2 px-2.5 py-2",
        )}
        aria-label={t("shell.user.signOut")}
      >
        <LogOut className="size-4 shrink-0 stroke-[2]" aria-hidden />
        {!isCompact ? (
          <span className="min-w-0 flex-1 truncate text-start text-[13px] font-bold">
            {t("shell.user.signOut")}
          </span>
        ) : null}
      </button>
    </div>
  );
}
