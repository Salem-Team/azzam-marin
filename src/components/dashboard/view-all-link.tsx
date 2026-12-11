import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/cn";

interface ViewAllLinkProps {
  href: string;
  label: string;
  className?: string;
  tone?: "default" | "onNavy" | "pill";
}

export function ViewAllLink({
  href,
  label,
  className,
  tone = "default",
}: ViewAllLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-0.5 text-[11px] font-semibold outline-none am-transition-colors",
        "hover:underline focus-visible:underline",
        tone === "onNavy"
          ? "text-white/90 hover:text-white"
          : "text-[var(--am-blue-700)]",
        tone === "pill" &&
          "h-6 rounded-full border border-[color-mix(in_srgb,var(--am-blue-700)_35%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-2.5 hover:bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] hover:no-underline",
        className,
      )}
    >
      {label}
      <ChevronRight className="size-3 rtl:rotate-180" aria-hidden />
    </Link>
  );
}
