import { cn } from "@/lib/cn";

/** Token-based tones — readable in both light and dark themes. */
const TONES = {
  pending:
    "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
  approved:
    "bg-[color-mix(in_srgb,var(--am-success-600)_16%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  inTransit:
    "bg-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
  delivered:
    "bg-[color-mix(in_srgb,var(--am-success-600)_16%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  low: "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
  out: "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
  sales:
    "bg-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
  purchase:
    "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
  finance:
    "bg-[color-mix(in_srgb,var(--am-success-600)_16%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  inventory:
    "bg-[color-mix(in_srgb,var(--am-navy-800)_18%,var(--am-surface-raised))] text-[var(--am-text-primary)]",
  pricing:
    "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]",
} as const;

export type StatusTone = keyof typeof TONES;

interface StatusBadgeProps {
  label: string;
  tone: StatusTone;
  className?: string;
}

export function StatusBadge({ label, tone, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full truncate rounded-full px-2 py-0.5 text-[10.5px] font-semibold leading-4",
        TONES[tone],
        className,
      )}
    >
      {label}
    </span>
  );
}
