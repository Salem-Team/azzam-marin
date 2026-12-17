import type { Locale } from "@/types/i18n";

/** FE-04: shared reason for an Export action disabled on an empty view. */
export function nothingToExportTitle(locale: Locale): string {
  return locale === "ar" ? "لا توجد سجلات للتصدير في هذا العرض." : "Nothing to export in this view.";
}

/** FE-04: Export disabled because the role cannot see these values. */
export function hiddenForRoleTitle(locale: Locale): string {
  return locale === "ar" ? "هذه البيانات مخفية لدورك." : "This data is hidden for your role.";
}

/** FE-04: Export disabled on a tab that is not exported (draft documents). */
export function draftsNotExportedTitle(locale: Locale): string {
  return locale === "ar" ? "المسودات لا تُصدَّر." : "Drafts are not exported.";
}
