"use client";

import { useRef, useState, type ReactNode } from "react";
import { CircleAlert, Info, PackageMinus, PackagePlus, Plus, Printer, Trash2 } from "lucide-react";

import { HUB_INPUT } from "@/components/finance/finance-hub-ui";
import { EntitySelect } from "@/components/forms/entity-select";
import { permitHtml } from "@/components/stock-permits/permit-print";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { stockPermitErrorMessage, tspm } from "@/i18n/stock-permits";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import { getStockQty, useWarehouseStock } from "@/lib/inventory-stock-store";
import { useItems } from "@/lib/items-store";
import { findItemByScan, printHtml } from "@/lib/pos-print";
import { useScanHandler } from "@/lib/hardware/scan-bus";
import { thw } from "@/i18n/hardware";
import { createStockPermit } from "@/lib/stock-permits-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { StockPermitRecord, StockPermitType } from "@/types/stock-permit";

function Field({ label, required, className, children }: { label: string; required?: boolean; className?: string; children: ReactNode }) {
  return (
    <label className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">
        {label}
        {required ? <span className="ms-0.5 text-[var(--am-danger-600)]">*</span> : null}
      </span>
      {children}
    </label>
  );
}

const BLANK = { itemId: "", qty: "1" };

export function StockPermitFormDialog({
  type,
  onClose,
  onSaved,
}: {
  type: StockPermitType | null;
  onClose: () => void;
  onSaved?: (p: StockPermitRecord) => void;
}) {
  if (!type) return null;
  return <Body key={type} type={type} onClose={onClose} onSaved={onSaved} />;
}

function Body({ type, onClose, onSaved }: { type: StockPermitType; onClose: () => void; onSaved?: (p: StockPermitRecord) => void }) {
  // Reads stock balances during render.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  useWarehouseStock();
  const warehouses = useWarehouses().filter((w) => w.status === "active");
  const items = useItems().filter((i) => i.status === "active");
  const lock = useRef(createSubmitLock());
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? "");
  const [documentDate, setDocumentDate] = useState(todayIsoDate());
  const [party, setParty] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState([{ ...BLANK }]);
  const [error, setError] = useState<string | null>(null);

  const issue = type === "issue";
  const filled = lines.filter((l) => l.itemId);
  const short = issue && warehouseId ? filled.filter((l) => Number(l.qty) > getStockQty(warehouseId, l.itemId)) : [];
  const valid = Boolean(warehouseId) && filled.length > 0 && filled.every((l) => Number(l.qty) > 0) && short.length === 0;

  // CR-HW-01 — a hardware scan adds the item (repeat scan +1).
  useScanHandler((code) => {
    const item = findItemByScan(code, items);
    if (!item) {
      toast.push(thw(locale, "hw.scanNotFound"), "error");
      return true;
    }
    setLines((prev) => {
      const at = prev.findIndex((l) => l.itemId === item.id);
      if (at >= 0) return prev.map((l, j) => (j === at ? { ...l, qty: String((Number(l.qty) || 0) + 1) } : l));
      const blank = prev.findIndex((l) => !l.itemId);
      if (blank >= 0) return prev.map((l, j) => (j === blank ? { ...l, itemId: item.id, qty: "1" } : l));
      return [...prev, { ...BLANK, itemId: item.id, qty: "1" }];
    });
    return true;
  });

  function setLine(i: number, patch: Partial<typeof BLANK>) {
    setLines((prev) => prev.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  }

  function save(print: boolean) {
    if (!valid || !lock.current.tryAcquire()) return;
    setError(null);
    try {
      const p = createStockPermit({ type, warehouseId, documentDate, party, reference, notes, lines });
      toast.push(tspm(locale, "spm.saved", { number: p.number }), "success");
      if (print) printHtml(permitHtml(p, locale));
      onSaved?.(p);
      onClose();
    } catch (e) {
      setError(stockPermitErrorMessage(locale, e));
    } finally {
      lock.current.release();
    }
  }

  const Icon = issue ? PackageMinus : PackagePlus;
  return (
    <ModalDialog
      open
      onClose={onClose}
      size="xl"
      variant="brand"
      icon={<Icon className="size-5" aria-hidden />}
      title={tspm(locale, issue ? "spm.type.issue" : "spm.type.receive")}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11.5px] text-[var(--am-text-muted)]">
            <Info className="size-3.5" aria-hidden />
            {tspm(locale, issue ? "spm.f.effectIssue" : "spm.f.effectReceive")}
          </span>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
              {tspm(locale, "spm.f.cancel")}
            </button>
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => save(true)} disabled={!valid}>
              <Printer className="size-4" aria-hidden />
              {tspm(locale, "spm.f.savePrint")}
            </button>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => save(false)} disabled={!valid}>
              <Icon className="size-4" aria-hidden />
              {tspm(locale, "spm.f.save")}
            </button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">
              {tspm(locale, "spm.f.warehouse")}
              <span className="ms-0.5 text-[var(--am-danger-600)]">*</span>
            </span>
            <EntitySelect
              className="w-full"
              label={tspm(locale, "spm.f.warehouse")}
              value={warehouseId}
              onChange={setWarehouseId}
              options={warehouses.map((w) => ({ id: w.id, label: locale === "ar" ? w.nameAr : w.nameEn, secondary: w.code }))}
              placeholder="—"
            />
          </div>
          <Field label={tspm(locale, "spm.f.date")} required>
            <input type="date" className={HUB_INPUT} dir="ltr" value={documentDate} onChange={(e) => setDocumentDate(e.target.value)} />
          </Field>
          <Field label={tspm(locale, issue ? "spm.f.partyIssue" : "spm.f.partyReceive")}>
            <input className={HUB_INPUT} value={party} onChange={(e) => setParty(e.target.value)} />
          </Field>
          <Field label={tspm(locale, "spm.f.reference")}>
            <input className={HUB_INPUT} dir="auto" value={reference} onChange={(e) => setReference(e.target.value)} />
          </Field>
        </div>

        <div className="overflow-hidden rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)]">
          <ul className="divide-y divide-[var(--am-border-default)]">
            {lines.map((line, i) => {
              const available = warehouseId && line.itemId ? getStockQty(warehouseId, line.itemId) : null;
              const over = issue && available != null && Number(line.qty) > available;
              return (
                <li key={i} className="grid grid-cols-[minmax(0,1fr)_96px_36px] items-end gap-2 px-3 py-2.5">
                  <div className="min-w-0">
                    <EntitySelect
                      scannable
                      className="w-full"
                      label={tspm(locale, "spm.f.item")}
                      value={line.itemId}
                      onChange={(id) => setLine(i, { itemId: id })}
                      options={[
                        { id: "", label: "—" },
                        ...items.map((it) => ({
                          id: it.id,
                          label: locale === "ar" ? it.nameAr : it.nameEn,
                          secondary: it.itemCode,
                          keywords: `${it.itemCode} ${it.nameEn} ${it.nameAr} ${it.barcode ?? ""}`,
                        })),
                      ]}
                      placeholder={tspm(locale, "spm.f.item")}
                    />
                    {available != null ? (
                      <span className={cn("mt-1 inline-block text-[11px] font-semibold", over ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]")}>
                        {tspm(locale, "spm.f.available")}: <span dir="ltr" className="tabular-nums">{formatCount(available, locale)}</span>
                      </span>
                    ) : null}
                  </div>
                  <label className="min-w-0">
                    <span className="mb-1 block text-[11px] font-bold text-[var(--am-text-secondary)]">{tspm(locale, "spm.f.qty")}</span>
                    <input
                      className={cn(HUB_INPUT, "text-end", over && "border-[var(--am-danger-600)]")}
                      dir="ltr"
                      inputMode="decimal"
                      value={line.qty}
                      onChange={(e) => setLine(i, { qty: e.target.value })}
                      aria-invalid={over || undefined}
                    />
                  </label>
                  <button
                    type="button"
                    className="am-focus-ring inline-flex size-9 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] hover:text-[var(--am-danger-600)] disabled:opacity-35"
                    onClick={() => setLines((prev) => prev.filter((_, j) => j !== i))}
                    disabled={lines.length <= 1}
                    aria-label={tspm(locale, "spm.f.removeLine")}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="border-t border-[var(--am-border-default)] px-3 py-2">
            <button
              type="button"
              className="am-focus-ring inline-flex items-center gap-1.5 rounded-[8px] px-2 py-1 text-[12.5px] font-bold text-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]"
              onClick={() => setLines((prev) => [...prev, { ...BLANK }])}
            >
              <Plus className="size-3.5" aria-hidden />
              {tspm(locale, "spm.f.addLine")}
            </button>
          </div>
        </div>

        <Field label={tspm(locale, "spm.f.notes")}>
          <textarea
            className="am-focus-ring min-h-[64px] w-full rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>

        {error ? (
          <p role="alert" className="flex items-start gap-2 rounded-[8px] bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-medium text-[var(--am-danger-600)]">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {error}
          </p>
        ) : null}
      </div>
    </ModalDialog>
  );
}
