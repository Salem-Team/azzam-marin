import type { Locale } from "@/types/i18n";
import type { StocktakingSession } from "@/types/stocktaking";
import { getItemById } from "@/lib/items-store";
import {
  effectivePhysicalQty,
  estimatedVarianceValueUsd,
  variancePercentage,
} from "@/lib/stocktaking-reconcile";
import { summarizeStocktaking } from "@/lib/stocktaking-store";

function esc(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function exportStocktakingSessionsCsv(
  sessions: readonly StocktakingSession[],
  locale: Locale,
  warehouseName: (warehouseId: string) => string,
): string {
  const headers = [
    "number",
    "kind",
    "status",
    "warehouse",
    "scope",
    "lines",
    "counted",
    "uncounted",
    "matching",
    "shortageLines",
    "surplusLines",
    "shortageQty",
    "surplusQty",
    "postedAdjustments",
    "completionPct",
    "createdAt",
  ];
  const rows = sessions.map((s) => {
    const sum = summarizeStocktaking(s);
    return [
      s.number,
      s.kind,
      s.status,
      warehouseName(s.warehouseId),
      s.scopeMode,
      String(sum.total),
      String(sum.counted),
      String(sum.uncounted),
      String(sum.matching),
      String(sum.shortageLines),
      String(sum.surplusLines),
      String(sum.shortageQty),
      String(sum.surplusQty),
      String(sum.postedAdjustments),
      String(sum.completionPct),
      s.createdAt,
    ]
      .map((c) => esc(c))
      .join(",");
  });
  const bom = locale === "ar" ? "\uFEFF" : "";
  return `${bom}${headers.join(",")}\n${rows.join("\n")}\n`;
}

/** Variance / line-level export for one or more sessions (filtered set). */
export function exportStocktakingVarianceCsv(
  sessions: readonly StocktakingSession[],
  locale: Locale,
  warehouseName: (warehouseId: string) => string,
): string {
  const headers = [
    "sessionNumber",
    "kind",
    "sessionStatus",
    "warehouse",
    "itemCode",
    "itemNameEn",
    "itemNameAr",
    "systemQty",
    "physicalQty",
    "recountQty",
    "effectivePhysical",
    "varianceQty",
    "variancePct",
    "estimatedVarianceUsd",
    "countStatus",
    "applyStatus",
    "applyError",
    "applyAdjustmentQty",
  ];
  const rows: string[] = [];
  for (const s of sessions) {
    const wh = warehouseName(s.warehouseId);
    for (const line of s.lines) {
      const physical = effectivePhysicalQty(line);
      const pct = variancePercentage(physical, line.systemQty);
      const item = getItemById(line.itemId);
      const est = estimatedVarianceValueUsd(line.variance, item?.costUsd);
      rows.push(
        [
          s.number,
          s.kind,
          s.status,
          wh,
          line.itemCode,
          line.nameEn,
          line.nameAr,
          line.systemQty == null ? "" : String(line.systemQty),
          line.physicalQty == null ? "" : String(line.physicalQty),
          line.recountQty == null ? "" : String(line.recountQty),
          physical == null ? "" : String(physical),
          line.variance == null ? "" : String(line.variance),
          pct == null ? "" : pct.toFixed(2),
          est == null ? "" : est.toFixed(2),
          line.countStatus,
          line.applyStatus,
          line.applyError ?? "",
          line.applyAdjustmentQty == null
            ? ""
            : String(line.applyAdjustmentQty),
        ]
          .map((c) => esc(c))
          .join(","),
      );
    }
  }
  const bom = locale === "ar" ? "\uFEFF" : "";
  return `${bom}${headers.join(",")}\n${rows.join("\n")}\n`;
}
