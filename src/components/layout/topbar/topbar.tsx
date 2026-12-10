"use client";

import { Menu } from "lucide-react";

import { GlobalSearch } from "@/components/layout/topbar/global-search";
import { LanguageSelector } from "@/components/layout/topbar/language-selector";
import { NotificationsMenu } from "@/components/layout/topbar/notifications-menu";
import { ThemeToggle } from "@/components/layout/topbar/theme-toggle";
import { TopbarDate } from "@/components/layout/topbar/topbar-date";
import { UserMenu } from "@/components/layout/topbar/user-menu";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";
import { useShell } from "@/providers/shell-provider";

/**
 * Client-reference header (RTL):
 * Visual LEFT (flex end): Avatar · Bell · Theme · Date · Language
 * Visual CENTER→RIGHT: large pill search
 * Breadcrumbs removed — they are not in the client mock.
 */
export function Topbar() {
  const { t } = useLocale();
  const { openMobile } = useShell();

  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex shrink-0 items-center gap-2 border-b border-[var(--am-border-default)] bg-[var(--am-surface-header)] px-3 backdrop-blur-md sm:gap-3 sm:px-4",
        "h-[var(--am-mobile-topbar-height)] lg:h-[var(--am-topbar-height)]",
        "pt-[env(safe-area-inset-top,0px)]",
        "am-transition-colors",
      )}
    >
      <IconButton
        label={t("shell.openMenu")}
        onClick={openMobile}
        className="am-touch-target shrink-0 lg:hidden"
      >
        <Menu className="size-4" aria-hidden />
      </IconButton>

      {/* First in DOM → RTL start (near sidebar / visual right): search */}
      <div className="mx-auto hidden min-w-0 flex-1 lg:block">
        <div className="ms-auto min-w-0 w-full max-w-[760px]">
          <GlobalSearch />
        </div>
      </div>

      {/* Last in DOM → RTL end (visual left): chrome cluster */}
      <div className="ms-auto flex shrink-0 items-center gap-1 sm:gap-1.5 lg:ms-0">
        <div className="lg:hidden">
          <GlobalSearch compact />
        </div>
        <div className="am-topbar-actions flex items-center gap-0.5 rounded-[12px] p-0.5">
          <UserMenu compact />
          <NotificationsMenu />
          <ThemeToggle />
        </div>
        <TopbarDate />
        <LanguageSelector />
      </div>
    </header>
  );
}
