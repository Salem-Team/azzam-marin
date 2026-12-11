"use client";

import { useRef, type ReactNode } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import {
  ChartLegend,
  type ChartLegendItem,
} from "@/components/dashboard/chart-legend";
import { useElementSize } from "@/hooks/use-element-size";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";

export interface DonutSlice {
  id: string;
  name: string;
  value: number;
  color: string;
}

interface DonutChartPanelProps {
  data: DonutSlice[];
  legendItems: ChartLegendItem[];
  centerPrimary: ReactNode;
  centerSecondary: ReactNode;
  tooltipFormatter?: (value: number, name: string, payload: DonutSlice) => ReactNode;
  className?: string;
  size?: "sm" | "md";
  /** Legend on the inline-start side, chart on the end (dashboard reference). */
  legendStart?: boolean;
  /** Size the ring from the panel height (clamped) instead of a fixed frame. */
  fillHeight?: boolean;
}

function radiiFor(sizePx: number, variant: "sm" | "md", cap?: number) {
  const box = Math.max(sizePx, 100);
  const outerCap = cap ?? (variant === "sm" ? 64 : 72);
  const outer = Math.min(Math.round(box * 0.38), outerCap);
  const inner = Math.round(outer * 0.72);
  return { inner, outer };
}

export function DonutChartPanel({
  data,
  legendItems,
  centerPrimary,
  centerSecondary,
  tooltipFormatter,
  className,
  size = "md",
  legendStart = false,
  fillHeight = false,
}: DonutChartPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const panelSize = useElementSize(panelRef);
  const fixedFrame = size === "sm" ? 132 : 148;
  const frameH = fillHeight
    ? Math.round(
        Math.min(
          Math.max((panelSize.height || fixedFrame) - 8, 120),
          // Keep room for the legend beside the ring.
          Math.max((panelSize.width || 400) * 0.48, 120),
          196,
        ),
      )
    : fixedFrame;
  const { width, height } = useElementSize(chartRef);
  const box = Math.min(width || frameH, height || frameH) || frameH;
  const { inner, outer } = radiiFor(
    box,
    size,
    fillHeight ? Math.round(frameH * 0.47) : undefined,
  );

  /*
   * Fit the centre value on one line inside the hole: font from the hole
   * diameter (~0.62 × ring box) and the label length, never wrapping into
   * the caption below.
   */
  const holeD = frameH * 0.62;
  const primaryChars =
    typeof centerPrimary === "string" || typeof centerPrimary === "number"
      ? String(centerPrimary).length
      : 8;
  const primaryFont = fillHeight
    ? Math.round(
        Math.min(19, Math.max(10, (holeD * 0.86) / (primaryChars * 0.6))),
      )
    : undefined;

  return (
    <div
      ref={panelRef}
      className={cn("am-donut-panel", fillHeight && "h-full", className)}
    >
      <div
        className={cn(
          "am-donut-layout",
          fillHeight && "h-full",
          legendStart && "am-donut-layout--legend-start",
        )}
      >
        <div
          ref={chartRef}
          className="am-donut-chart"
          style={{ width: frameH, height: frameH }}
        >
          <ChartFrame
            useTokenHeight={false}
            height={frameH}
            className="!h-full !min-h-0"
          >
            <ResponsiveContainer width="100%" height="100%">
              <PieChart margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={fillHeight ? Math.round(outer * 0.66) : inner}
                  outerRadius={outer}
                  paddingAngle={1.5}
                  stroke="none"
                  isAnimationActive={false}
                >
                  {data.map((entry) => (
                    <Cell key={entry.id} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, name, item) => {
                    const n = typeof value === "number" ? value : Number(value);
                    const payload = (
                      item && typeof item === "object" && "payload" in item
                        ? item.payload
                        : undefined
                    ) as DonutSlice | undefined;
                    if (tooltipFormatter && payload) {
                      return [tooltipFormatter(n, String(name), payload), ""];
                    }
                    return [formatCount(n), String(name)];
                  }}
                  contentStyle={{
                    borderRadius: 8,
                    border: "1px solid var(--am-border-default)",
                    background: "var(--am-surface-raised)",
                    color: "var(--am-text-primary)",
                    fontSize: 12,
                    maxWidth: 220,
                  }}
                  wrapperStyle={{ zIndex: 20 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </ChartFrame>
          <div
            className="am-donut-center"
            style={fillHeight ? { padding: "22%" } : undefined}
          >
            <span
              className={cn(
                "am-donut-center-primary",
                fillHeight && "whitespace-nowrap",
              )}
              style={primaryFont ? { fontSize: primaryFont } : undefined}
            >
              {centerPrimary}
            </span>
            <span
              className={cn(
                "am-donut-center-secondary",
                fillHeight && "whitespace-nowrap",
              )}
              style={
                primaryFont
                  ? { fontSize: Math.max(9, Math.min(12, primaryFont * 0.66)) }
                  : undefined
              }
            >
              {centerSecondary}
            </span>
          </div>
        </div>

        <ChartLegend items={legendItems} />
      </div>
    </div>
  );
}
