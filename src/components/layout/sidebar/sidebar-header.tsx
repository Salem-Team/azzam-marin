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
        isCompact ? "px-1 py-2" : "px-1.5 pb-2 pt-2",
        className,
      )}
    >
      {showCollapseControl && !isCompact ? (
        <div className="absolute start-1 top-1 z-[2] hidden lg:block">
          <IconButton
            label={collapsed ? t("shell.expand") : t("shell.collapse")}
            tone="navy"
            onClick={toggleCollapsed}
            aria-pressed={collapsed}
            className="size-5"
          >
            <CollapseIcon
              className={cn("size-2.5", dir === "rtl" && "scale-x-[-1]")}
              aria-hidden
            />
          </IconButton>
        </div>
      ) : null}

      <div
        className={cn(
          "flex min-w-0 items-center",
          isCompact ? "justify-center" : "flex-col gap-1 text-center",
        )}
      >
        <Link
          href="/dashboard"
          className={cn(
            "group flex min-w-0 items-center rounded-[var(--am-radius-md)] outline-none",
            "focus-visible:ring-2 focus-visible:ring-[var(--am-action-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--am-navy-950)]",
            isCompact ? "justify-center" : "w-full flex-col gap-1",
          )}
          aria-label={t("app.name")}
        >
          <span
            className={cn(
              "relative shrink-0 overflow-hidden rounded-full bg-[var(--am-navy-950)] shadow-[0_6px_16px_rgba(3,31,67,0.35)] ring-2 ring-white/30",
              isCompact ? "size-9" : "size-11",
            )}
          >
            <Image
              src="/brand/azzam-marine-logo.png"
              alt={t("app.shortName")}
              fill
              sizes={isCompact ? "36px" : "44px"}
              className="scale-[1.08] object-cover object-center"
              priority
            />
          </span>
          {!isCompact ? (
            <span className="min-w-0 overflow-hidden px-0.5">
              <span
                dir="ltr"
                className="block truncate text-[10.5px] font-bold tracking-[0.04em] text-[var(--am-text-on-navy)]"
              >
                AZZAM MARINE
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
