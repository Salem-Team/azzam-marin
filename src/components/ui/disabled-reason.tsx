"use client";

import { Info } from "lucide-react";

import { cn } from "@/lib/cn";

/**
 * FE-04: one short line saying why the related action is disabled. Render it
 * only while the action is disabled, and point the button's
 * `aria-describedby` at `id` so assistive tech reads the same reason.
 */
export function DisabledReason({
  id,
  reason,
  className,
}: {
  id: string;
  reason: string | null | undefined;
  className?: string;
}) {
  if (!reason) return null;
  return (
    <p
      id={id}
      className={cn(
        "flex min-w-0 items-center gap-1.5 text-[11.5px] font-medium leading-snug text-[var(--am-text-secondary)]",
        className,
      )}
    >
      <Info className="size-3.5 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
      <span className="min-w-0">{reason}</span>
    </p>
  );
}
