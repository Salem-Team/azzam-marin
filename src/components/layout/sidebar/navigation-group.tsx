"use client";

import { ChevronDown } from "lucide-react";

import { NavigationItem } from "@/components/layout/sidebar/navigation-item";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";
import { useShell } from "@/providers/shell-provider";
import type { NavGroup } from "@/types/navigation";

interface NavigationGroupProps {
  group: NavGroup;
  forceExpanded?: boolean;
}

export function NavigationGroup({
  group,
  forceExpanded = false,
}: NavigationGroupProps) {
  const { t } = useLocale();
  const { collapsed, isGroupExpanded, toggleGroup } = useShell();
  const isCompact = collapsed && !forceExpanded;
  const expanded = isGroupExpanded(group.id);
  const label = t(group.labelKey);

  if (group.flat) {
    return (
      <div className="space-y-0.5">
        <ul className="space-y-0.5">
          {group.items.map((item) => (
            <NavigationItem
              key={item.id}
              item={item}
              forceExpanded={forceExpanded}
            />
          ))}
        </ul>
      </div>
    );
  }

  if (isCompact) {
    return (
      <div className="space-y-0.5">
        <div
          className="mx-auto my-2 h-px w-7 bg-[var(--am-border-on-navy)]"
          role="separator"
          aria-hidden
        />
        <ul className="space-y-0.5">
          {group.items.map((item) => (
            <NavigationItem
              key={item.id}
              item={item}
              forceExpanded={forceExpanded}
            />
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      <button
        type="button"
        onClick={() => toggleGroup(group.id)}
        aria-expanded={expanded}
        className={cn(
          "flex min-h-[36px] w-full items-center justify-between gap-2 rounded-[8px] px-2 py-1.5 text-start outline-none am-transition-colors",
          "text-[13px] font-semibold text-white/90",
          "hover:bg-[var(--am-surface-nav-hover)] hover:text-white",
          "focus-visible:ring-2 focus-visible:ring-[var(--am-action-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--am-navy-950)]",
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {group.icon ? (
            <group.icon
              className="size-4 shrink-0 text-white/85"
              strokeWidth={2}
              aria-hidden
            />
          ) : null}
          <span className="min-w-0 truncate leading-snug" title={label}>
            {label}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-3.5 shrink-0 stroke-[2] text-white/55 am-transition-transform motion-reduce:transition-none",
            expanded ? "rotate-0" : "-rotate-90 rtl:rotate-90",
          )}
          aria-hidden
        />
      </button>
      <div
        className={cn(
          "grid am-transition-transform motion-reduce:transition-none",
          "transition-[grid-template-rows] duration-[var(--am-duration-normal)] ease-[var(--am-ease-standard)]",
          expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <ul
          className={cn(
            "space-y-0.5 overflow-hidden",
            !expanded && "invisible",
          )}
          aria-hidden={!expanded}
        >
          {group.items.map((item) => (
            <NavigationItem
              key={item.id}
              item={item}
              forceExpanded={forceExpanded}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}
