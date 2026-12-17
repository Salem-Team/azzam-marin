"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { EntitySelect } from "@/components/forms/entity-select";
import { PageSurface } from "@/components/layout/page-frame";
import { useToast } from "@/components/ui/toast";
import { tc } from "@/i18n/catalog";
import { to } from "@/i18n/ops";
import {
  createEngineCompatibility,
  EngineCompatibilityError,
  rejectEngineCompatibility,
  useEngineCompatibilityLinks,
  verifyEngineCompatibility,
} from "@/lib/engine-compatibility-store";
import type { EngineCompatibilityLink } from "@/types/engine-compatibility";
import { formatDateTime } from "@/lib/format";
import { getMarineEngineById } from "@/lib/marine-engines-store";
import {
  marineEngineDetailsHref,
  sparePartDetailsHref,
} from "@/lib/record-routes";
import { getSparePartById, useSpareParts } from "@/lib/spare-parts-store";
import type { EngineCompatibilityEvidenceType } from "@/types/engine-compatibility";
import type { Locale } from "@/types/i18n";

function statusTone(
  status: string,
): "approved" | "pending" | "out" | "inventory" {
  if (status === "verified") return "approved";
  if (status === "rejected" || status === "superseded") return "out";
  if (status === "pending_review") return "pending";
  return "inventory";
}

export function EngineCompatibilityReviewPanel({
  engineId,
  locale,
}: {
  engineId: string;
  locale: Locale;
}) {
  const toast = useToast();
  const allLinks = useEngineCompatibilityLinks();
  const spareParts = useSpareParts();
  const rows = useMemo(
    () => allLinks.filter((l) => l.engineId === engineId),
    [engineId, allLinks],
  );
  const [sparePartId, setSparePartId] = useState("");
  const [evidenceRef, setEvidenceRef] = useState("");
  const [evidenceType, setEvidenceType] =
    useState<EngineCompatibilityEvidenceType>("manufacturer_catalog");
  const [serialRangeNote, setSerialRangeNote] = useState("");

  const sparePartOptions = useMemo(
    () =>
      spareParts.map((p) => ({
        id: p.id,
        label: p.partNumber,
        keywords: p.partNumber,
      })),
    [spareParts],
  );

  const evidenceTypeOptions = useMemo(
    () =>
      (
        [
          "manufacturer_catalog",
          "oem_cross_reference",
          "technical_document",
          "approved_record",
          "manual_verification",
          "other",
        ] as const
      ).map((id) => ({ id, label: id })),
    [],
  );

  function submit() {
    try {
      createEngineCompatibility({
        engineId,
        sparePartId,
        evidenceType,
        evidenceRef,
        evidenceNotes: "",
        serialRangeNote,
      });
      setEvidenceRef("");
      toast.push(to(locale, "ops.saveSuccess"));
    } catch (e) {
      toast.push(
        e instanceof EngineCompatibilityError
          ? e.code
          : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  return (
    <PageSurface fill={false} className="overflow-hidden !shadow-none">
      <header className="border-b border-[var(--am-border-default)] px-4 py-2.5">
        <h2 className="text-[13px] font-bold">
          {tc(locale, "engines.compat.review")}
        </h2>
        <p className="mt-1 text-[11.5px] text-[var(--am-text-secondary)]">
          {tc(locale, "engines.compat.note")}
        </p>
      </header>
      <div className="grid gap-2 border-b border-[var(--am-border-default)] px-4 py-3 sm:grid-cols-2">
        <div className="grid gap-1 text-[12px]">
          Spare part
          <EntitySelect
            quickCreate="sparePart"
            className="am-input"
            label="Spare part"
            value={sparePartId}
            onChange={setSparePartId}
            options={sparePartOptions}
            placeholder="—"
            searchPlaceholder={to(locale, "ops.search")}
          />
        </div>
        <div className="grid gap-1 text-[12px]">
          Evidence type
          <SearchableEntitySelect
            className="am-input"
            label="Evidence type"
            value={evidenceType}
            onChange={(id) =>
              setEvidenceType(id as EngineCompatibilityEvidenceType)
            }
            options={evidenceTypeOptions}
            searchPlaceholder={to(locale, "ops.search")}
          />
        </div>
        <label className="grid gap-1 text-[12px] sm:col-span-2">
          Evidence reference
          <input
            className="am-input"
            value={evidenceRef}
            onChange={(e) => setEvidenceRef(e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-[12px] sm:col-span-2">
          Serial range (optional)
          <input
            className="am-input"
            value={serialRangeNote}
            onChange={(e) => setSerialRangeNote(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="am-btn am-btn--primary sm:col-span-2"
          onClick={submit}
        >
          {tc(locale, "engines.compat.submit")}
        </button>
      </div>
      <CompatibilityRows
        rows={rows}
        locale={locale}
        mode="engine"
        onVerify={(id) => {
          try {
            verifyEngineCompatibility(id);
            toast.push(tc(locale, "engines.compat.verified"));
          } catch (e) {
            toast.push(
              e instanceof EngineCompatibilityError
                ? e.code
                : to(locale, "ops.saveError"),
              "error",
            );
          }
        }}
        onReject={(id) => {
          try {
            rejectEngineCompatibility(id);
            toast.push(tc(locale, "engines.compat.rejected"));
          } catch (e) {
            toast.push(
              e instanceof EngineCompatibilityError
                ? e.code
                : to(locale, "ops.saveError"),
              "error",
            );
          }
        }}
      />
    </PageSurface>
  );
}

export function SpareCompatibilityPanel({
  sparePartId,
  locale,
}: {
  sparePartId: string;
  locale: Locale;
}) {
  const allLinks = useEngineCompatibilityLinks();
  const rows = useMemo(
    () => allLinks.filter((l) => l.sparePartId === sparePartId),
    [sparePartId, allLinks],
  );
  return (
    <PageSurface fill={false} className="overflow-hidden !shadow-none">
      <header className="border-b border-[var(--am-border-default)] px-4 py-2.5">
        <h2 className="text-[13px] font-bold">
          {tc(locale, "engines.compat.review")}
        </h2>
      </header>
      <CompatibilityRows rows={rows} locale={locale} mode="spare" />
    </PageSurface>
  );
}

function CompatibilityRows({
  rows,
  locale,
  mode,
  onVerify,
  onReject,
}: {
  rows: readonly EngineCompatibilityLink[];
  locale: Locale;
  mode: "engine" | "spare";
  onVerify?: (id: string) => void;
  onReject?: (id: string) => void;
}) {
  if (rows.length === 0) {
    return (
      <p className="px-4 py-6 text-[12.5px] text-[var(--am-text-secondary)]">
        {tc(locale, "engines.compat.empty")}
      </p>
    );
  }
  return (
    <ul className="divide-y divide-[var(--am-border-default)]">
      {rows.map((row) => {
        const spare = getSparePartById(row.sparePartId);
        const engine = getMarineEngineById(row.engineId);
        return (
          <li
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12.5px]"
          >
            <div className="min-w-0">
              {mode === "engine" ? (
                <Link
                  href={sparePartDetailsHref(row.sparePartId)}
                  className="font-mono font-semibold text-[var(--am-text-link)] hover:underline"
                  dir="ltr"
                >
                  {spare?.partNumber ?? row.sparePartId}
                </Link>
              ) : (
                <Link
                  href={marineEngineDetailsHref(row.engineId)}
                  className="font-semibold text-[var(--am-text-link)] hover:underline"
                >
                  {engine
                    ? `${engine.manufacturer} ${engine.model}`
                    : row.engineId}
                </Link>
              )}
              <p className="mt-0.5 text-[11px] text-[var(--am-text-secondary)]">
                {row.evidenceType}: {row.evidenceRef}
                {row.serialRangeNote ? ` · ${row.serialRangeNote}` : ""}
              </p>
              {row.verifiedAt ? (
                <p className="mt-0.5 text-[11px]" dir="ltr">
                  {formatDateTime(row.verifiedAt, locale)}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={statusTone(row.status)} label={row.status} />
              {row.status === "pending_review" ||
              row.status === "unverified" ? (
                <>
                  {onVerify ? (
                    <button
                      type="button"
                      className="am-btn am-btn--secondary am-btn--sm"
                      onClick={() => onVerify(row.id)}
                    >
                      {tc(locale, "engines.compat.verify")}
                    </button>
                  ) : null}
                  {onReject ? (
                    <button
                      type="button"
                      className="am-btn am-btn--secondary am-btn--sm"
                      onClick={() => onReject(row.id)}
                    >
                      {tc(locale, "engines.compat.reject")}
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
