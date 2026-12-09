"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";
import { useShell } from "@/providers/shell-provider";
import type { NavItem } from "@/types/navigation";

const subscribeNoop = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

interface NavigationItemProps {
  item: NavItem;
  forceExpanded?: boolean;
}

export function NavigationItem({
  item,
  forceExpanded = false,
}: NavigationItemProps) {
  const pathname = usePathname();
  const { t } = useLocale();
  const { collapsed, closeMobile } = useShell();
  // Defer compact chrome until after mount so SSR/client sidebar prefs cannot
  // change label vs icon-only structure during hydration.
  const mounted = useSyncExternalStore(
    subscribeNoop,
    getClientMounted,
    getServerMounted,
  );
  const isCompact = mounted && collapsed && !forceExpanded;
  const label = t(item.labelKey);
  const Icon = item.icon;
  const active =
    pathname === item.href ||
    (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));

  const link = (
    <Link
      href={item.href}
      onClick={() => closeMobile()}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex min-h-[32px] items-center rounded-[7px] am-text-nav outline-none",
        "am-transition-colors motion-reduce:transition-none",
        "focus-visible:ring-2 focus-visible:ring-[var(--am-action-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--am-navy-950)]",
        isCompact ? "justify-center px-0 py-0" : "gap-1.5 px-1.5 py-1",
        active
          ? "bg-[linear-gradient(135deg,var(--am-surface-nav-active)_0%,var(--am-surface-nav-active-end)_100%)] font-semibold text-white shadow-[0_6px_16px_rgba(8,117,225,0.38)]"
          : "text-[var(--am-nav-label)] hover:bg-[var(--am-surface-nav-hover)] hover:text-[var(--am-text-on-navy)]",
      )}
    >
      <Icon
        className={cn(
          "size-[15px] shrink-0",
          active
            ? "text-white"
            : "text-[var(--am-nav-icon-default)] group-hover:text-[var(--am-text-on-navy)]",
        )}
        strokeWidth={2}
        aria-hidden
      />
      {!isCompact ? (
        <span
          className="min-w-0 flex-1 truncate text-[12.5px] font-medium leading-snug"
          title={label}
        >
          {label}
        </span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </Link>
  );

  return (
    <li>
      <Tooltip label={label} enabled={isCompact}>
        {link}
      </Tooltip>
    </li>
  );
}
