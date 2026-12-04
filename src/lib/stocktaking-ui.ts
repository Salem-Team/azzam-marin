import type { StatusTone } from "@/components/dashboard/status-badge";
import { tst, type StocktakingKey } from "@/i18n/stocktaking";
import type { Locale } from "@/types/i18n";
import type {
  StocktakingLineApplyStatus,
  StocktakingLineCountStatus,
  StocktakingStatus,
} from "@/types/stocktaking";

const ERROR_KEYS: Record<string, StocktakingKey> = {
  "uncounted-lines": "stk.error.uncounted-lines",
  "empty-scope": "stk.error.empty-scope",
  "inactive-warehouse": "stk.error.inactive-warehouse",
  "invalid-qty": "stk.error.invalid-qty",
  "unresolved-recounts": "stk.error.unresolved-recounts",
  "incomplete-counts": "stk.error.incomplete-counts",
  "not-found": "stk.error.not-found",
  "invalid-transition": "stk.error.invalid-transition",
  "session-immutable": "stk.error.session-immutable",
};

export function stocktakingErrorMessage(
  locale: Locale,
  code: string | undefined,
): string {
  if (!code) return tst(locale, "stk.error.generic");
  const key = ERROR_KEYS[code];
  return key ? tst(locale, key) : tst(locale, "stk.error.generic");
}

export function stocktakingStatusLabel(
  locale: Locale,
  status: StocktakingStatus,
): string {
  return tst(locale, `stk.status.${status}`);
}

export function stocktakingApplyLabel(
  locale: Locale,
  status: StocktakingLineApplyStatus,
): string {
  return tst(locale, `stk.apply.${status}`);
}

export function stocktakingMovementTypeLabel(
  locale: Locale,
  type: string,
): string {
  const key = `stk.mov.${type}` as StocktakingKey;
  const known = [
    "stk.mov.receipt",
    "stk.mov.issue",
    "stk.mov.transfer_out",
    "stk.mov.transfer_in",
    "stk.mov.adjustment",
  ] as const;
  if ((known as readonly string[]).includes(key)) {
    return tst(locale, key);
  }
  return type;
}

export function stocktakingStatusTone(status: StocktakingStatus): StatusTone {
  switch (status) {
    case "draft":
      return "pending";
    case "in_progress":
    case "counting_completed":
      return "inTransit";
    case "submitted":
      return "sales";
    case "approved":
      return "approved";
    case "applying":
      return "inventory";
    case "applied":
      return "delivered";
    case "cancelled":
      return "out";
    case "failed":
      return "low";
    default:
      return "inventory";
  }
}

export function stocktakingLineCountTone(
  status: StocktakingLineCountStatus,
): StatusTone {
  switch (status) {
    case "not_counted":
      return "pending";
    case "counted":
      return "inTransit";
    case "recount_required":
      return "low";
    case "under_review":
      return "sales";
    case "approved":
      return "approved";
    default:
      return "inventory";
  }
}

export function stocktakingApplyTone(
  status: StocktakingLineApplyStatus,
): StatusTone {
  switch (status) {
    case "pending":
      return "pending";
    case "applied":
      return "delivered";
    case "skipped":
      return "inventory";
    case "failed":
      return "out";
    default:
      return "inventory";
  }
}
