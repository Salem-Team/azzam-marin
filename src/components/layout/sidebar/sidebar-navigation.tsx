"use client";

import { useMemo } from "react";

import { NavigationGroup } from "@/components/layout/sidebar/navigation-group";
import { canViewNavItem, resolveMockUserPermissions } from "@/config/permissions";
import { NAVIGATION_GROUPS } from "@/config/navigation";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import type { NavGroup } from "@/types/navigation";

interface SidebarNavigationProps {
  forceExpanded?: boolean;
}

function filterGroups(groups: readonly NavGroup[]): NavGroup[] {
  const permissions = resolveMockUserPermissions();
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          !item.retired && canViewNavItem(item.permissionKey, permissions),
      ),
    }))
    .filter((group) => group.items.length > 0);
}

export function SidebarNavigation({
  forceExpanded = false,
}: SidebarNavigationProps) {
  const persona = useDemoPersona();
  const groups = useMemo(() => {
    void persona;
    return filterGroups(NAVIGATION_GROUPS);
  }, [persona]);

  return (
    <nav
      className="flex-1 overflow-y-auto overflow-x-hidden px-1.5 py-2 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.18)_transparent]"
      aria-label="Primary"
    >
      <div className="flex flex-col gap-2.5 pb-2">
        {groups.map((group) => (
          <NavigationGroup
            key={group.id}
            group={group}
            forceExpanded={forceExpanded}
          />
        ))}
      </div>
    </nav>
  );
}
