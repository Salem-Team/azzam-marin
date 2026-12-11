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
        /* Client mock: denser navy rail rows + solid bright-blue active. */
        "group relative flex min-h-[36px] items-center rounded-[8px] am-text-nav outline-none",
        "am-transition-colors motion-reduce:transition-none",
        "focus-visible:ring-2 focus-visible:ring-[var(--am-action-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--am-navy-950)]",
        isCompact ? "justify-center px-0 py-0" : "gap-2 px-2 py-1.5",
        active
          ? "bg-[linear-gradient(90deg,var(--am-blue-600)_0%,var(--am-blue-500)_100%)] font-semibold text-white shadow-[0_8px_18px_rgba(8,117,225,0.42)]"
          : "text-white/90 hover:bg-[var(--am-surface-nav-hover)] hover:text-white",
      )}
    >
      <Icon
        className={cn(
          "size-4 shrink-0",
          active ? "text-white" : "text-white/85 group-hover:text-white",
        )}
        strokeWidth={2}
        aria-hidden
      />
      {!isCompact ? (
        <span
          className="min-w-0 flex-1 truncate text-[13px] font-medium leading-snug"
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
