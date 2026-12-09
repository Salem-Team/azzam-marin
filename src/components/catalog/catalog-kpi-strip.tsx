import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

type Tone = "navy" | "blue" | "green" | "orange" | "red";

const TONES: Record<Tone, { icon: string; accent: string }> = {
  navy: {
    icon: "bg-[color-mix(in_srgb,var(--am-blue-700)_14%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
    accent: "bg-[var(--am-navy-900)]",
  },
  blue: {
    icon: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
    accent: "bg-[var(--am-blue-700)]",
  },
  green: {
    icon: "bg-[color-mix(in_srgb,var(--am-success-600)_16%,var(--am-surface-raised))] text-[var(--am-success-600)]",
    accent: "bg-[var(--am-success-600)]",
  },
  orange: {
    icon: "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
    accent: "bg-[var(--am-warning-600)]",
  },
  red: {
    icon: "bg-[color-mix(in_srgb,var(--am-danger-600)_16%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
    accent: "bg-[var(--am-danger-600)]",
  },
};

export interface CatalogKpiCard {
  id: string;
  label: string;
  value: string;
  icon: LucideIcon;
  tone: Tone;
}

export function CatalogKpiStrip({ cards }: { cards: readonly CatalogKpiCard[] }) {
  return (
    <div
      className={cn(
        "am-kpi-grid",
        cards.length === 4 && "am-kpi-grid--quad",
      )}
      data-count={cards.length}
    >
      {cards.map((card) => {
        const Icon = card.icon;
        const tone = TONES[card.tone];
        return (
          <article
            key={card.id}
            className="am-kpi-tile relative min-h-0 items-stretch overflow-hidden p-0"
          >
            <span
              className={cn("absolute inset-y-0 start-0 w-[3px]", tone.accent)}
              aria-hidden
            />
            <div className="flex min-h-[4.5rem] min-w-0 flex-1 items-center gap-3 px-3 py-3 ps-4">
              <span
                className={cn(
                  "am-icon-well inline-flex size-10 shrink-0 items-center justify-center rounded-full",
                  tone.icon,
                )}
              >
                <Icon className="size-[18px]" aria-hidden />
              </span>
              <div className="min-w-0">
                <p
                  className="line-clamp-2 text-[13px] font-semibold leading-snug text-[var(--am-text-secondary)] [overflow-wrap:anywhere]"
                  title={card.label}
                >
                  {card.label}
                </p>
                <p
                  className="am-text-financial mt-0.5 truncate text-[22px] font-extrabold leading-none tracking-tight text-[var(--am-text-primary)]"
                  title={card.value}
                >
                  {card.value}
                </p>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
