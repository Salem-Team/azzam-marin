import { cn } from "@/lib/cn";

type CurrencyCode = "USD" | "EGP";

interface CurrencyFlagProps {
  code: CurrencyCode | string;
  className?: string;
}

/** Compact circular currency markers matching the exchange-rates reference. */
export function CurrencyFlag({ code, className }: CurrencyFlagProps) {
  return (
    <span
      className={cn(
        "relative inline-flex size-7 shrink-0 overflow-hidden rounded-full shadow-[inset_0_0_0_1px_rgba(15,23,42,0.08)]",
        className,
      )}
      aria-hidden
    >
      <FlagArt code={code} />
    </span>
  );
}

function FlagArt({ code }: { code: string }) {
  switch (code) {
    case "USD":
      return (
        <svg viewBox="0 0 32 32" className="size-full" focusable="false">
          <rect width="32" height="32" fill="#B22234" />
          <rect y="3.5" width="32" height="3.5" fill="#fff" />
          <rect y="10.5" width="32" height="3.5" fill="#fff" />
          <rect y="17.5" width="32" height="3.5" fill="#fff" />
          <rect y="24.5" width="32" height="3.5" fill="#fff" />
          <rect width="14" height="17.5" fill="#3C3B6E" />
        </svg>
      );
    default:
      return (
        <span className="flex size-full items-center justify-center bg-[var(--am-blue-100)] text-[10px] font-bold text-[var(--am-text-primary)]">
          {code.slice(0, 1)}
        </span>
      );
  }
}
