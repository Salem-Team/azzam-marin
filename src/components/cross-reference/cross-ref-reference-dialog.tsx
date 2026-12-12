"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleAlert, Hash, Link2 } from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { tc } from "@/i18n/catalog";
import { txh } from "@/i18n/cross-reference-hub";
import { cn } from "@/lib/cn";
import { crossReferenceDetailsHref } from "@/lib/record-routes";
import { CROSS_REFERENCE_NUMBER_TYPES, nextTypedReferenceId } from "@/lib/spare-parts/cross-reference-numbers";
import { upsertSpareTypedReference } from "@/lib/spare-parts-store";
import { useLocale } from "@/providers/locale-provider";
import type { CrossReferenceNumberTypeId, SparePartRecord, SparePartTypedReference } from "@/types/catalog";

const VALUE_MAX = 80;
const NOTES_MAX = 300;

const norm = (v: string) => v.trim().replace(/\s+/g, " ").toUpperCase();

/** Other spares carrying the same normalized number — a hint, never a block. */
export function sharedNumberOwners(value: string, selfId: string, parts: readonly SparePartRecord[]): SparePartRecord[] {
  const n = norm(value);
  if (!n) return [];
  return parts.filter(
    (p) =>
      p.id !== selfId &&
      [p.partNumber, p.oemNumber, p.manufacturerPartNumber, ...(p.typedReferences ?? []).map((r) => r.value)].some((v) => norm(v) === n),
  );
}

const fieldClass =
  "am-focus-ring mt-1 w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] text-[var(--am-text-primary)] outline-none placeholder:text-[var(--am-text-muted)]";
const labelClass = "text-[12px] font-semibold text-[var(--am-text-secondary)]";

export function CrossRefReferenceDialog({
  open,
  part,
  parts,
  reference,
  onClose,
  onSaved,
}: {
  open: boolean;
  part: SparePartRecord;
  parts: readonly SparePartRecord[];
  reference: SparePartTypedReference | null;
  onClose: () => void;
  onSaved: (mode: "create" | "edit") => void;
}) {
  const { locale } = useLocale();
  const isEdit = Boolean(reference);
  const [type, setType] = useState<CrossReferenceNumberTypeId>(reference?.type ?? "oem");
  const [value, setValue] = useState(reference?.value ?? "");
  const [manufacturer, setManufacturer] = useState(reference?.manufacturer ?? part.manufacturer);
  const [notes, setNotes] = useState(reference?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const trimmed = value.trim();
  const owners = sharedNumberOwners(trimmed, part.id, parts);
  const isSpine =
    Boolean(trimmed) && [part.partNumber, part.oemNumber, part.manufacturerPartNumber].some((v) => norm(v) === norm(trimmed));

  function submit() {
    setError(null);
    if (!trimmed) {
      setError(txh(locale, "xh.num.errRequired"));
      return;
    }
    if (isSpine) {
      setError(txh(locale, "xh.num.errSpine"));
      return;
    }
    setBusy(true);
    try {
      upsertSpareTypedReference(part.id, {
        id: reference?.id ?? nextTypedReferenceId(),
        type,
        value: trimmed.slice(0, VALUE_MAX),
        manufacturer: manufacturer.trim(),
        notes: notes.trim().slice(0, NOTES_MAX),
      });
      onSaved(isEdit ? "edit" : "create");
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      setError(code === "duplicate-reference" ? txh(locale, "xh.num.errDuplicate") : tc(locale, "xref.form.error.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={() => (!busy ? onClose() : undefined)}
      title={txh(locale, isEdit ? "xh.num.editTitle" : "xh.num.addTitle")}
      variant="brand"
      icon={<Hash className="size-5" aria-hidden />}
      subtitle={
        <span dir="ltr" className="font-mono">
          {part.partNumber} · {part.manufacturer}
        </span>
      }
      size="md"
      footer={
        <>
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" disabled={busy} onClick={onClose}>
            {tc(locale, "items.form.cancel")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" disabled={busy} onClick={submit}>
            {txh(locale, isEdit ? "xh.num.save" : "xh.num.create")}
          </button>
        </>
      }
    >
      <form
        className="flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {error ? (
          <p
            role="alert"
            className="rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] text-[var(--am-danger-600)]"
          >
            {error}
          </p>
        ) : null}

        <div>
          <span className={labelClass}>{tc(locale, "xref.col.refType")}</span>
          <div className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-3" role="radiogroup" aria-label={tc(locale, "xref.col.refType")}>
            {CROSS_REFERENCE_NUMBER_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={type === t}
                onClick={() => setType(t)}
                className={cn(
                  "am-focus-ring rounded-[8px] border px-2.5 py-2 text-[12px] font-bold am-transition-colors",
                  type === t
                    ? "border-[var(--am-blue-700)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
                    : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] hover:border-[var(--am-blue-700)]",
                )}
              >
                {tc(locale, `xref.refType.${t}`)}
              </button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className={labelClass}>
            {tc(locale, "xref.col.refValue")} <span className="text-[var(--am-danger-600)]">*</span>
          </span>
          <input
            className={cn(fieldClass, "font-mono")}
            dir="ltr"
            value={value}
            maxLength={VALUE_MAX}
            autoFocus
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        {owners.length > 0 ? (
          <p className="-mt-1.5 flex flex-wrap items-center gap-1.5 rounded-[8px] bg-[var(--am-blue-100)] px-2.5 py-1.5 text-[11.5px] text-[var(--am-text-primary)]">
            <Link2 className="size-3.5 text-[var(--am-blue-700)]" aria-hidden />
            {txh(locale, "xh.num.sharedWith")}
            {owners.slice(0, 4).map((o) => (
              <Link key={o.id} href={crossReferenceDetailsHref(o.id)} className="font-mono font-bold text-[var(--am-blue-700)] hover:underline" dir="ltr">
                {o.partNumber}
              </Link>
            ))}
          </p>
        ) : null}
        {isSpine ? (
          <p className="-mt-1.5 flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--am-warning-600)]">
            <CircleAlert className="size-3.5" aria-hidden />
            {txh(locale, "xh.num.errSpine")}
          </p>
        ) : null}

        <label className="block">
          <span className={labelClass}>{txh(locale, "xh.list.manufacturer")}</span>
          <SearchableEntitySelect
            label={txh(locale, "xh.list.manufacturer")}
            value={manufacturer}
            onChange={setManufacturer}
            options={[...new Set([part.manufacturer, ...parts.map((p) => p.manufacturer), manufacturer].filter(Boolean))]
              .sort((a, b) => a.localeCompare(b))
              .map((m) => ({ id: m, label: m }))}
            placeholder={txh(locale, "xh.list.manufacturer")}
          />
        </label>

        <label className="block">
          <span className={labelClass}>{tc(locale, "xref.col.notes")}</span>
          <textarea
            className={cn(fieldClass, "min-h-[76px] resize-y")}
            value={notes}
            maxLength={NOTES_MAX}
            onChange={(e) => setNotes(e.target.value)}
          />
          <span className="mt-0.5 block text-end text-[10.5px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
            {notes.length}/{NOTES_MAX}
          </span>
        </label>
      </form>
    </ModalDialog>
  );
}
