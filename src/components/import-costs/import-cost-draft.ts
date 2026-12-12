import { tic, type ImportCostsKey } from "@/i18n/import-costs";
import type { Locale } from "@/types/i18n";
import type {
  ImportCostAllocationMethod,
  ImportCostChargeCurrency,
  ImportCostChargeKind,
  ImportCostFormValues,
  ImportCostRecord,
} from "@/types/import-cost";
import type { ImportShipmentRecord } from "@/types/import-shipment";

/** Editable worksheet model shared by the add/edit popup and the record page. */
export interface ChargeDraft {
  key: string;
  kind: ImportCostChargeKind;
  description: string;
  reference: string;
  currency: ImportCostChargeCurrency;
  amount: string;
  fxRate: string;
  method: ImportCostAllocationMethod | "";
}

export interface WorksheetDraft {
  method: ImportCostAllocationMethod;
  charges: ChargeDraft[];
  manual: Record<string, string>;
  notes: string;
}

let keySeq = 0;
export const nextChargeKey = () =>
  `row-${Date.now().toString(36)}-${(keySeq += 1)}`;

export function blankCharge(kind: ImportCostChargeKind): ChargeDraft {
  return {
    key: nextChargeKey(),
    kind,
    description: "",
    reference: "",
    currency: "USD",
    amount: "",
    fxRate: "",
    method: "",
  };
}

export function emptyDraft(
  method: ImportCostAllocationMethod = "value",
): WorksheetDraft {
  return { method, charges: [blankCharge("freight")], manual: {}, notes: "" };
}

function defaultLabels(kind: ImportCostChargeKind): string[] {
  const key = `icx.charge.${kind}` as ImportCostsKey;
  return [tic("en", key), tic("ar", key)];
}

/** Typed description only — the charge-type label is a default, kept bilingual on save. */
function customDescription(
  kind: ImportCostChargeKind,
  text: string | undefined,
): string {
  const value = (text ?? "").trim();
  return defaultLabels(kind).includes(value) ? "" : value;
}

export function draftFromRecord(
  record: ImportCostRecord,
  locale: Locale,
): WorksheetDraft {
  const manual: Record<string, string> = {};
  for (const s of record.manualShares) manual[s.itemId] = String(s.amount);
  return {
    method: record.allocationMethod,
    charges: record.charges.map((c) => ({
      key: c.id,
      kind: c.kind,
      description: customDescription(
        c.kind,
        locale === "ar"
          ? c.descriptionAr || c.descriptionEn
          : c.descriptionEn || c.descriptionAr,
      ),
      reference: c.reference ?? "",
      currency: c.currency ?? "USD",
      amount: String(
        c.currency === "EGP" ? (c.originalAmount ?? c.amount) : c.amount,
      ),
      fxRate: c.fxRate ? String(c.fxRate) : "",
      method: c.allocationMethod ?? "",
    })),
    manual,
    notes: record.notes ?? "",
  };
}

/** USD value of a draft charge (EGP converted at its own rate, 2-decimal rounding like the store). */
export function chargeUsd(c: ChargeDraft): number {
  const amount = Number(c.amount);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (c.currency === "EGP") {
    const fx = Number(c.fxRate);
    return fx > 0 ? Math.round((amount / fx) * 100) / 100 : 0;
  }
  return amount;
}

export function chargeFxMissing(c: ChargeDraft): boolean {
  return (
    c.currency === "EGP" && Number(c.amount) > 0 && !(Number(c.fxRate) > 0)
  );
}

export function draftSignature(d: WorksheetDraft): string {
  return JSON.stringify({
    m: d.method,
    c: d.charges.map((c) => [
      c.kind,
      c.description.trim(),
      c.reference.trim(),
      c.currency,
      Number(c.amount) || 0,
      Number(c.fxRate) || 0,
      c.method,
    ]),
    s: Object.entries(d.manual)
      .map(([k, v]) => [k, Number(v) || 0] as const)
      .filter(([, v]) => v > 0)
      .sort(([a], [b]) => a.localeCompare(b)),
    n: d.notes.trim(),
  });
}

/** Allocation-engine input for the live preview. */
export function draftAllocationInput(d: WorksheetDraft) {
  return {
    charges: d.charges.map((c) => ({
      id: c.key,
      amount: chargeUsd(c),
      allocationMethod: (c.method || null) as ImportCostAllocationMethod | null,
    })),
    allocationMethod: d.method,
    manualShares: Object.entries(d.manual).map(([itemId, v]) => ({
      itemId,
      amount: Number(v) || 0,
    })),
  };
}

/** Store form values; blank charge rows (no amount) are dropped. */
export function draftToValues(
  d: WorksheetDraft,
  shipmentId: string,
  shipment: ImportShipmentRecord | undefined,
): ImportCostFormValues {
  return {
    shipmentId,
    allocationMethod: d.method,
    notes: d.notes.trim(),
    charges: d.charges
      .filter((c) => c.amount.trim() !== "")
      .map((c) => {
        const custom = customDescription(c.kind, c.description);
        return {
          kind: c.kind,
          descriptionEn:
            custom || tic("en", `icx.charge.${c.kind}` as ImportCostsKey),
          descriptionAr:
            custom || tic("ar", `icx.charge.${c.kind}` as ImportCostsKey),
          amount: c.amount,
          allocationMethod: c.method,
          reference: c.reference.trim(),
          currency: c.currency,
          fxRate: c.fxRate,
        };
      }),
    manualShares:
      d.method === "manual"
        ? (shipment?.lines ?? []).map((l) => ({
            itemId: l.itemId,
            amount: d.manual[l.itemId] ?? "0",
          }))
        : undefined,
  };
}
