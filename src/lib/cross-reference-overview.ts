/**
 * Cross Reference hub + part record analytics (Annex 01 §32, §35, §36).
 *
 * Pure derivations over SparePartRecord.alternativeLinks + typedReferences.
 * The spare-parts store stays the single source of truth — nothing here
 * persists. Relationships are directional (original → alternative) exactly as
 * the annex defines "القطعة الأصلية / القطعة البديلة".
 */

import type { CrossRefRelationshipRow } from "@/lib/cross-reference-query";
import { CROSS_REFERENCE_NUMBER_TYPES } from "@/lib/spare-parts/cross-reference-numbers";
import { classifySpareStock, type SpareOnHandLike, type SpareStockHealth } from "@/lib/spare-parts-overview";
import type {
  CatalogItem,
  CompatibilityDegreeId,
  CrossReferenceNumberTypeId,
  SparePartRecord,
} from "@/types/catalog";

export const DEGREE_ORDER: readonly CompatibilityDegreeId[] = ["exact", "high", "partial", "functional"];

/** Lower rank = stronger match. */
export function degreeRank(degree: CompatibilityDegreeId): number {
  return DEGREE_ORDER.indexOf(degree);
}

/** Partial / functional matches need a human check before substitution. */
export function degreeNeedsReview(degree: CompatibilityDegreeId): boolean {
  return degree === "partial" || degree === "functional";
}

export type OnHandOf = (item: CatalogItem | undefined) => SpareOnHandLike;

export interface CrossRefPartStock {
  qty: number;
  health: SpareStockHealth;
}

export function partStock(part: SparePartRecord, itemsById: ReadonlyMap<string, CatalogItem>, onHandOf: OnHandOf): CrossRefPartStock {
  const item = itemsById.get(part.itemId);
  const onHand = onHandOf(item);
  return { qty: onHand.qty, health: classifySpareStock(item, onHand) };
}

/** True when the part can actually be handed over today. */
export function isAvailable(stock: CrossRefPartStock): boolean {
  return (stock.health === "ok" || stock.health === "below_min") && stock.qty > 0;
}

/** Original is short (out / below minimum) — a substitute matters. */
export function isShort(stock: CrossRefPartStock): boolean {
  return stock.health === "out" || stock.health === "below_min";
}

/* ─────────────────────────── part profile ─────────────────────────── */

export interface CrossRefPartProfile {
  part: SparePartRecord;
  item: CatalogItem | undefined;
  /** Rows where this part is the original. */
  outgoing: CrossRefRelationshipRow[];
  /** Rows where this part is listed as someone else's alternative. */
  incoming: CrossRefRelationshipRow[];
  /** Distinct counterpart parts across both directions. */
  linkedPartIds: string[];
  typedCount: number;
  typedByType: Record<CrossReferenceNumberTypeId, number>;
  /** Spine numbers present (PN / OEM / MPN). */
  spineCount: number;
  /** Annex number kinds covered (spine + typed), out of 5. */
  typesCovered: number;
  /** Distinct normalized numbers (spine + typed) — duplicates counted once. */
  uniqueNumbers: number;
  bestDegree: CompatibilityDegreeId | null;
}

function emptyTypeCounts(): Record<CrossReferenceNumberTypeId, number> {
  return { oem: 0, part_number: 0, mpn: 0, alternative: 0, compatible: 0 };
}

export function buildPartProfile(
  part: SparePartRecord,
  rows: readonly CrossRefRelationshipRow[],
  itemsById: ReadonlyMap<string, CatalogItem>,
): CrossRefPartProfile {
  const outgoing = rows.filter((r) => r.originalId === part.id);
  const incoming = rows.filter((r) => r.alternativeId === part.id);
  const linked = new Set<string>();
  for (const r of outgoing) linked.add(r.alternativeId);
  for (const r of incoming) linked.add(r.originalId);
  const typedByType = emptyTypeCounts();
  for (const ref of part.typedReferences ?? []) typedByType[ref.type] += 1;
  const covered = new Set<CrossReferenceNumberTypeId>();
  if (part.partNumber.trim()) covered.add("part_number");
  if (part.oemNumber.trim()) covered.add("oem");
  if (part.manufacturerPartNumber.trim()) covered.add("mpn");
  for (const t of CROSS_REFERENCE_NUMBER_TYPES) if (typedByType[t] > 0) covered.add(t);
  const degrees = [...outgoing, ...incoming].map((r) => r.degree);
  const bestDegree = degrees.length
    ? degrees.reduce((best, d) => (degreeRank(d) < degreeRank(best) ? d : best))
    : null;
  return {
    part,
    item: itemsById.get(part.itemId),
    outgoing,
    incoming,
    linkedPartIds: [...linked],
    typedCount: (part.typedReferences ?? []).length,
    typedByType,
    spineCount: [part.partNumber, part.oemNumber, part.manufacturerPartNumber].filter((v) => v.trim()).length,
    typesCovered: covered.size,
    uniqueNumbers: normalizedNumbers(part).size,
    bestDegree,
  };
}

/* ─────────────────────────── relationship health ─────────────────────────── */

/** Original → alternative without the reverse link recorded. */
export function isOneWay(row: CrossRefRelationshipRow, rows: readonly CrossRefRelationshipRow[]): boolean {
  return !rows.some((r) => r.originalId === row.alternativeId && r.alternativeId === row.originalId);
}

export function reverseRowOf(
  row: CrossRefRelationshipRow,
  rows: readonly CrossRefRelationshipRow[],
): CrossRefRelationshipRow | undefined {
  return rows.find((r) => r.originalId === row.alternativeId && r.alternativeId === row.originalId);
}

export interface SubstitutionOpportunity {
  original: SparePartRecord;
  originalItem: CatalogItem | undefined;
  originalStock: CrossRefPartStock;
  /** Best available alternative (strongest degree, then most stock). */
  best: CrossRefRelationshipRow;
  bestStock: CrossRefPartStock;
  availableCount: number;
}

/**
 * Annex §32 business purpose: when the requested part is short, surface the
 * alternatives that can be sold instead. Ranked by degree, then stock.
 */
export function rankAvailableAlternatives(
  outgoing: readonly CrossRefRelationshipRow[],
  itemsById: ReadonlyMap<string, CatalogItem>,
  onHandOf: OnHandOf,
): { row: CrossRefRelationshipRow; stock: CrossRefPartStock }[] {
  return outgoing
    .map((row) => ({ row, stock: partStock(row.alternative, itemsById, onHandOf) }))
    .filter((x) => isAvailable(x.stock))
    .sort((a, b) => degreeRank(a.row.degree) - degreeRank(b.row.degree) || b.stock.qty - a.stock.qty);
}

export function buildSubstitutionOpportunities(
  parts: readonly SparePartRecord[],
  rows: readonly CrossRefRelationshipRow[],
  itemsById: ReadonlyMap<string, CatalogItem>,
  onHandOf: OnHandOf,
): SubstitutionOpportunity[] {
  const out: SubstitutionOpportunity[] = [];
  for (const part of parts) {
    const stock = partStock(part, itemsById, onHandOf);
    if (!isShort(stock)) continue;
    const ranked = rankAvailableAlternatives(
      rows.filter((r) => r.originalId === part.id),
      itemsById,
      onHandOf,
    );
    if (ranked.length === 0) continue;
    out.push({
      original: part,
      originalItem: itemsById.get(part.itemId),
      originalStock: stock,
      best: ranked[0]!.row,
      bestStock: ranked[0]!.stock,
      availableCount: ranked.length,
    });
  }
  return out.sort(
    (a, b) =>
      (a.originalStock.health === "out" ? 0 : 1) - (b.originalStock.health === "out" ? 0 : 1) ||
      degreeRank(a.best.degree) - degreeRank(b.best.degree),
  );
}

/* ─────────────────────────── hub overview ─────────────────────────── */

export interface CrossRefAttentionRow {
  kind: "review" | "oneWay" | "isolated";
  key: string;
  partId: string;
  alternativeId?: string;
  row?: CrossRefRelationshipRow;
  part: SparePartRecord;
}

export interface CrossRefOverview {
  relationships: number;
  alternativeKind: number;
  compatibleKind: number;
  totalParts: number;
  coveredParts: number;
  coveragePct: number | null;
  typedNumbers: number;
  partsWithTypedNumbers: number;
  strongMatches: number;
  strongPct: number | null;
  needsReview: number;
  oneWay: number;
  crossBrand: number;
  byDegree: Record<CompatibilityDegreeId, number>;
  byType: Record<CrossReferenceNumberTypeId, number>;
  isolated: SparePartRecord[];
  attention: CrossRefAttentionRow[];
  substitutions: SubstitutionOpportunity[];
}

export function buildCrossRefOverview(input: {
  parts: readonly SparePartRecord[];
  rows: readonly CrossRefRelationshipRow[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  onHandOf: OnHandOf;
}): CrossRefOverview {
  const { parts, rows, itemsById, onHandOf } = input;
  const covered = new Set<string>();
  for (const r of rows) {
    covered.add(r.originalId);
    covered.add(r.alternativeId);
  }
  const byDegree: Record<CompatibilityDegreeId, number> = { exact: 0, high: 0, partial: 0, functional: 0 };
  for (const r of rows) byDegree[r.degree] += 1;
  const byType = emptyTypeCounts();
  let typedNumbers = 0;
  let partsWithTypedNumbers = 0;
  for (const p of parts) {
    const refs = p.typedReferences ?? [];
    if (refs.length > 0) partsWithTypedNumbers += 1;
    typedNumbers += refs.length;
    for (const ref of refs) byType[ref.type] += 1;
  }
  const strongMatches = byDegree.exact + byDegree.high;
  const oneWayRows = rows.filter((r) => isOneWay(r, rows));
  const reviewRows = rows.filter((r) => degreeNeedsReview(r.degree));
  const isolated = parts.filter((p) => !covered.has(p.id) && (p.typedReferences ?? []).length === 0);

  const attention: CrossRefAttentionRow[] = [
    ...reviewRows.map((row) => ({
      kind: "review" as const,
      key: `review:${row.id}`,
      partId: row.originalId,
      alternativeId: row.alternativeId,
      row,
      part: row.original,
    })),
    ...oneWayRows
      .filter((r) => !degreeNeedsReview(r.degree))
      .map((row) => ({
        kind: "oneWay" as const,
        key: `oneway:${row.id}`,
        partId: row.originalId,
        alternativeId: row.alternativeId,
        row,
        part: row.original,
      })),
    ...isolated.map((part) => ({ kind: "isolated" as const, key: `iso:${part.id}`, partId: part.id, part })),
  ];

  return {
    relationships: rows.length,
    alternativeKind: rows.filter((r) => r.relationshipKind === "alternative").length,
    compatibleKind: rows.filter((r) => r.relationshipKind === "compatible").length,
    totalParts: parts.length,
    coveredParts: covered.size,
    coveragePct: parts.length ? Math.round((covered.size / parts.length) * 1000) / 10 : null,
    typedNumbers,
    partsWithTypedNumbers,
    strongMatches,
    strongPct: rows.length ? Math.round((strongMatches / rows.length) * 1000) / 10 : null,
    needsReview: reviewRows.length,
    oneWay: oneWayRows.length,
    crossBrand: rows.filter(
      (r) => r.original.manufacturer.trim().toLowerCase() !== r.alternative.manufacturer.trim().toLowerCase(),
    ).length,
    byDegree,
    byType,
    isolated,
    attention,
    substitutions: buildSubstitutionOpportunities(parts, rows, itemsById, onHandOf),
  };
}

/* ─────────────────────────── comparison ─────────────────────────── */

export interface CrossRefComparison {
  sharedEngineIds: string[];
  originalOnlyEngineIds: string[];
  alternativeOnlyEngineIds: string[];
  /** Normalized reference values carried by both parts. */
  sharedNumbers: string[];
  sameManufacturer: boolean;
  sameCategory: boolean;
  /** Alternative sell price vs original, in % (EGP list). Null when unknown. */
  priceDeltaPct: number | null;
}

function normalizedNumbers(part: SparePartRecord): Set<string> {
  const set = new Set<string>();
  const add = (v: string) => {
    const n = v.trim().replace(/\s+/g, " ").toUpperCase();
    if (n) set.add(n);
  };
  add(part.partNumber);
  add(part.oemNumber);
  add(part.manufacturerPartNumber);
  for (const r of part.typedReferences ?? []) add(r.value);
  return set;
}

export function compareParts(
  original: SparePartRecord,
  alternative: SparePartRecord,
  originalItem: CatalogItem | undefined,
  alternativeItem: CatalogItem | undefined,
): CrossRefComparison {
  const a = new Set(original.compatibleEngineIds);
  const b = new Set(alternative.compatibleEngineIds);
  const na = normalizedNumbers(original);
  const nb = normalizedNumbers(alternative);
  const sellA = originalItem?.sellEgp ?? 0;
  const sellB = alternativeItem?.sellEgp ?? 0;
  return {
    sharedEngineIds: [...a].filter((id) => b.has(id)),
    originalOnlyEngineIds: [...a].filter((id) => !b.has(id)),
    alternativeOnlyEngineIds: [...b].filter((id) => !a.has(id)),
    sharedNumbers: [...na].filter((n) => nb.has(n)),
    sameManufacturer: original.manufacturer.trim().toLowerCase() === alternative.manufacturer.trim().toLowerCase(),
    sameCategory: original.partCategory === alternative.partCategory,
    priceDeltaPct: sellA > 0 && sellB > 0 ? Math.round(((sellB - sellA) / sellA) * 1000) / 10 : null,
  };
}

/** Activity actions written by the spare store for §32 changes. */
export const CROSS_REF_ACTIVITY_ACTIONS: readonly string[] = [
  "add-alternative",
  "update-alternative",
  "remove-alternative",
  "add-reference",
  "update-reference",
  "remove-reference",
];
