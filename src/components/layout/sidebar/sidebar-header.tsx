"use client";

import Image from "next/image";
import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { IconButton } from "@/components/ui/icon-button";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";
import { useShell } from "@/providers/shell-provider";

interface SidebarHeaderProps {
  forceExpanded?: boolean;
  className?: string;
  showCollapseControl?: boolean;
}

export function SidebarHeader({
  forceExpanded = false,
  className,
  showCollapseControl = true,
}: SidebarHeaderProps) {
  const { t, dir } = useLocale();
  const { collapsed, toggleCollapsed } = useShell();
  const isCompact = collapsed && !forceExpanded;
  const CollapseIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <div
      className={cn(
        "relative shrink-0 border-b border-[var(--am-border-on-navy)]",
        isCompact ? "px-2 py-3" : "px-3 pb-3.5 pt-3.5",
        className,
      )}
    >
      {showCollapseControl && !isCompact ? (
        <div className="absolute start-2 top-2 z-[2] hidden lg:block">
          <IconButton
            label={collapsed ? t("shell.expand") : t("shell.collapse")}
            tone="navy"
            onClick={toggleCollapsed}
            aria-pressed={collapsed}
            className="size-7"
          >
            <CollapseIcon
              className={cn("size-3.5", dir === "rtl" && "scale-x-[-1]")}
              aria-hidden
            />
          </IconButton>
        </div>
      ) : null}

      <div
        className={cn(
          "flex min-w-0 items-center",
          isCompact ? "justify-center" : "flex-col gap-2 text-center",
        )}
      >
        <Link
          href="/dashboard"
          className={cn(
            "group flex min-w-0 items-center rounded-[var(--am-radius-md)] outline-none",
            "focus-visible:ring-2 focus-visible:ring-[var(--am-action-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--am-navy-950)]",
            isCompact ? "justify-center" : "w-full flex-col gap-2",
          )}
          aria-label={t("app.name")}
        >
          <span
            className={cn(
              "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-[0_6px_16px_rgba(3,31,67,0.3)] ring-2 ring-white/25",
              isCompact ? "size-10" : "size-[58px]",
            )}
          >
            <Image
              src="/brand/azzam-marine-logo.png"
              alt={t("app.shortName")}
              width={58}
              height={58}
              className="size-full object-contain p-1"
              priority
            />
          </span>
          {!isCompact ? (
            <span className="min-w-0 overflow-hidden px-1">
              <span
                dir="ltr"
                className="block truncate text-[13px] font-bold tracking-[0.08em] text-[var(--am-text-on-navy)]"
              >
                AZZAM MARINE
              </span>
              <span className="mt-0.5 block truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--am-text-on-navy-muted)]">
                {t("app.descriptor")}
              </span>
            </span>
          ) : null}
        </Link>
      </div>

      {showCollapseControl && isCompact ? (
        <div className="mt-2 hidden justify-center lg:flex">
          <Tooltip label={t("shell.expand")}>
            <IconButton
              label={t("shell.expand")}
              tone="navy"
              onClick={toggleCollapsed}
              aria-pressed={collapsed}
              className="size-8"
            >
              <CollapseIcon
                className={cn("size-4", dir === "rtl" && "scale-x-[-1]")}
                aria-hidden
              />
            </IconButton>
          </Tooltip>
        </div>
      ) : null}
    </div>
  );
}
