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

/**
 * Client-reference sidebar brand block:
 * official logo mark + stacked AZZAM / MARINE wordmark.
 */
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
        isCompact ? "px-1 py-2.5" : "px-2 pb-3 pt-3",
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
          isCompact ? "justify-center" : "flex-col gap-1.5 text-center",
        )}
      >
        <Link
          href="/dashboard"
          className={cn(
            "group flex min-w-0 items-center rounded-[var(--am-radius-md)] outline-none",
            "focus-visible:ring-2 focus-visible:ring-[var(--am-action-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--am-navy-950)]",
            isCompact ? "justify-center" : "w-full flex-col gap-1.5",
          )}
          aria-label={t("app.name")}
        >
          <span
            className={cn(
              "relative shrink-0 overflow-hidden rounded-full bg-[var(--am-navy-950)]",
              "shadow-[0_8px_20px_rgba(3,31,67,0.45)] ring-2 ring-white/35",
              isCompact ? "size-10" : "size-[68px]",
            )}
          >
            <Image
              src="/brand/azzam-marine-logo.png"
              alt={t("app.shortName")}
              fill
              sizes={isCompact ? "40px" : "68px"}
              className="scale-[1.06] object-cover object-center"
              priority
            />
          </span>
          {!isCompact ? (
            <span className="min-w-0 overflow-hidden px-0.5">
              {/* Reference wordmark: stacked AZZAM / MARINE under the official mark. */}
              <span
                dir="ltr"
                className="block truncate text-[19px] font-extrabold leading-none tracking-[0.08em] text-white"
              >
                AZZAM
              </span>
              <span
                dir="ltr"
                className="mt-1 block truncate text-[13px] font-bold leading-none tracking-[0.22em] text-white/90"
              >
                MARINE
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
