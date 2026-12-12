"use client";

import { useRef, useState, type ReactNode } from "react";
import { CircleAlert, Pencil, Undo2 } from "lucide-react";

import { HUB_INPUT, HUB_NUM, HUB_TD, HUB_TH, HUB_THEAD } from "@/components/finance/finance-hub-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { EntitySelect } from "@/components/forms/entity-select";
import { useToast } from "@/components/ui/toast";
import { purchaseReturnErrorMessage, tprt } from "@/i18n/purchase-returns";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { formatIsoDate, formatMoneyExact } from "@/lib/format";
import { getGoodsReceiptById } from "@/lib/goods-receipts-store";
import { getStockQty, useWarehouseStock } from "@/lib/inventory-stock-store";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import {
  createPurchaseReturn,
  postPurchaseReturn,
  returnableQty,
  updatePurchaseReturnDraft,
  usePurchaseReturns,
} from "@/lib/purchase-returns-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { useSuppliers } from "@/lib/suppliers-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import type { PurchaseReturnRecord } from "@/types/purchase-return";

function Field({ label, htmlFor, required, className, children }: { label: string; htmlFor?: string; required?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[12px] font-bold text-[var(--am-text-secondary)]">
        {label}
        {required ? <span className="ms-0.5 text-[var(--am-danger-600)]">*</span> : null}
      </label>
      {children}
    </div>
  );
}

/** Warehouse the invoice's goods were received into (first active receipt). */
function defaultWarehouse(invoice: PurchaseInvoiceRecord | undefined): string {
  if (!invoice) return "";
  for (const id of invoice.goodsReceiptIds) {
    const gr = getGoodsReceiptById(id);
    if (gr?.warehouseId) return gr.warehouseId;
  }
  return invoice.warehouseId || "";
}

export function PurchaseReturnFormDialog({
  open,
  onClose,
  editing,
  initialInvoiceId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  editing?: PurchaseReturnRecord;
  initialInvoiceId?: string;
  onSaved?: (record: PurchaseReturnRecord) => void;
}) {
  if (!open) return null;
  return <Body onClose={onClose} editing={editing} initialInvoiceId={initialInvoiceId} onSaved={onSaved} />;
}

function Body({
  onClose,
  editing,
  initialInvoiceId,
  onSaved,
}: {
  onClose: () => void;
  editing?: PurchaseReturnRecord;
  initialInvoiceId?: string;
  onSaved?: (record: PurchaseReturnRecord) => void;
}) {
  // Reads module stores (returnable qty, stock) during render.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const invoices = usePurchaseInvoices();
  const suppliers = useSuppliers();
  const warehouses = useWarehouses();
  usePurchaseReturns();
  useWarehouseStock();
  const lock = useRef(createSubmitLock());

  const [invoiceId, setInvoiceId] = useState(editing?.invoiceId ?? initialInvoiceId ?? "");
  const [warehouseId, setWarehouseId] = useState(
    () => editing?.warehouseId ?? defaultWarehouse(invoices.find((i) => i.id === initialInvoiceId)),
  );
  const [returnDate, setReturnDate] = useState(editing?.returnDate ?? todayIsoDate());
  const [reason, setReason] = useState(editing?.reason ?? "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries((editing?.lines ?? []).map((l) => [l.invoiceLineId, String(l.quantity)])),
  );
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<PurchaseReturnRecord | undefined>(editing);

  const posted = invoices.filter((i) => i.status === "posted");
  const invoice = posted.find((i) => i.id === invoiceId);
  const supplierName = (id: string) => {
    const s = suppliers.find((x) => x.id === id);
    return s ? (locale === "ar" ? s.nameAr : s.nameEn) : id;
  };

  const invoiceOptions = posted.map((i) => ({
    id: i.id,
    label: i.number,
    secondary: `${supplierName(i.supplierId)} · ${formatIsoDate(i.invoiceDate, locale)}`,
    keywords: `${i.number} ${i.supplierInvoiceNumber} ${supplierName(i.supplierId)}`,
  }));

  const total = invoice
    ? invoice.lines.reduce((s, l) => {
        const q = Number(qty[l.id]);
        return s + (Number.isFinite(q) && q > 0 ? q * l.unitPrice : 0);
      }, 0)
    : 0;

  function chooseInvoice(id: string) {
    setError(null);
    setInvoiceId(id);
    setQty({});
    setWarehouseId(defaultWarehouse(posted.find((i) => i.id === id)));
  }

  function submit(post: boolean) {
    if (!lock.current.tryAcquire()) return;
    try {
      const values = {
        invoiceId,
        warehouseId,
        returnDate,
        reason,
        notes,
        lines: (invoice?.lines ?? []).map((l) => ({ invoiceLineId: l.id, quantity: qty[l.id] ?? "" })),
      };
      const saved = draft ? updatePurchaseReturnDraft(draft.id, values) : createPurchaseReturn(values);
      setDraft(saved);
      const final = post ? postPurchaseReturn(saved.id) : saved;
      toast.push(tprt(locale, post ? "prt.posted" : "prt.saved"), "success");
      onSaved?.(final);
      onClose();
    } catch (e) {
      setError(purchaseReturnErrorMessage(locale, e));
    } finally {
      lock.current.release();
    }
  }

  const m = (x: number) => formatMoneyExact(x, invoice?.currency ?? "USD", locale);

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="2xl"
      variant="brand"
      icon={editing ? <Pencil className="size-[18px]" aria-hidden /> : <Undo2 className="size-5" aria-hidden />}
      title={tprt(locale, editing ? "prt.form.title.edit" : "prt.form.title.create")}
      subtitle={editing ? <span dir="ltr" className="font-mono font-bold text-white">{editing.number}</span> : undefined}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] font-bold text-[var(--am-text-primary)]">
            {tprt(locale, "prt.form.total")}: <span dir="ltr" className="tabular-nums">{m(total)}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
              {tprt(locale, "prt.cancel")}
            </button>
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => submit(false)} disabled={!invoice}>
              {tprt(locale, "prt.save")}
            </button>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => submit(true)} disabled={!invoice || total <= 0}>
              {tprt(locale, "prt.saveAndPost")}
            </button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={tprt(locale, "prt.form.invoice")} required className="sm:col-span-2 lg:col-span-1">
            <SearchableEntitySelect
              value={invoiceId}
              onChange={chooseInvoice}
              options={invoiceOptions}
              label={tprt(locale, "prt.form.invoice")}
              placeholder="—"
              searchPlaceholder={tprt(locale, "prt.form.invoice")}
            />
          </Field>
          <Field label={tprt(locale, "prt.form.warehouse")} required>
            <EntitySelect
              quickCreate="warehouse"
              value={warehouseId}
              onChange={(id) => {
                setError(null);
                setWarehouseId(id);
              }}
              options={warehouses
                .filter((w) => w.status === "active")
                .map((w) => ({ id: w.id, label: locale === "ar" ? w.nameAr : w.nameEn, secondary: w.code, keywords: `${w.code} ${w.nameEn} ${w.nameAr}` }))}
              label={tprt(locale, "prt.form.warehouse")}
              placeholder="—"
              searchPlaceholder={tprt(locale, "prt.form.warehouse")}
            />
          </Field>
          <Field label={tprt(locale, "prt.form.date")} htmlFor="prt-date" required>
            <input id="prt-date" type="date" dir="ltr" className={HUB_INPUT} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
          </Field>
        </div>

        <div className="min-w-0 overflow-x-auto rounded-[10px] border border-[var(--am-border-default)]">
          {!invoice ? (
            <p className="px-3 py-6 text-center text-[12.5px] text-[var(--am-text-secondary)]">
              {tprt(locale, posted.length === 0 ? "prt.form.noInvoices" : "prt.form.pickInvoice")}
            </p>
          ) : (
            <table className="w-full min-w-[640px] text-[12.5px]">
              <thead className={HUB_THEAD}>
                <tr>
                  <th className={HUB_TH}>{tprt(locale, "prt.form.item")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tprt(locale, "prt.form.invoiced")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tprt(locale, "prt.form.returnable")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tprt(locale, "prt.form.onHand")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tprt(locale, "prt.form.unitCost")}</th>
                  <th className={cn(HUB_TH, "w-[7.5rem] text-end")}>{tprt(locale, "prt.form.qty")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tprt(locale, "prt.form.lineTotal")}</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lines.map((l) => {
                  const returnable = returnableQty(invoice, l.id, draft?.id);
                  const onHand = warehouseId ? getStockQty(warehouseId, l.itemId) : 0;
                  const q = Number(qty[l.id]);
                  const over = Number.isFinite(q) && (q > returnable + 1e-9 || (warehouseId !== "" && q > onHand + 1e-9));
                  return (
                    <tr key={l.id} className="border-t border-[var(--am-border-default)]">
                      <td className={HUB_TD}>
                        <p className="font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? l.descriptionAr || l.descriptionEn : l.descriptionEn}</p>
                        <p className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                          {l.itemCode}
                        </p>
                      </td>
                      <td className={HUB_NUM}>{l.quantity}</td>
                      <td className={cn(HUB_NUM, "font-semibold")}>{returnable}</td>
                      <td className={cn(HUB_NUM, warehouseId && onHand < returnable && "text-[var(--am-warning-600)]")}>{warehouseId ? onHand : "—"}</td>
                      <td className={HUB_NUM} dir="ltr">
                        {m(l.unitPrice)}
                      </td>
                      <td className={cn(HUB_TD, "text-end")}>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          max={returnable}
                          step="1"
                          dir="ltr"
                          aria-label={`${tprt(locale, "prt.form.qty")} ${l.itemCode}`}
                          disabled={returnable <= 0}
                          className={cn(HUB_INPUT, "h-8 w-[6.5rem] text-end tabular-nums", over && "border-[var(--am-danger-600)]")}
                          value={qty[l.id] ?? ""}
                          onChange={(e) => {
                            setError(null);
                            setQty((prev) => ({ ...prev, [l.id]: e.target.value }));
                          }}
                        />
                      </td>
                      <td className={cn(HUB_NUM, "font-bold")} dir="ltr">
                        {m(Number.isFinite(q) && q > 0 ? q * l.unitPrice : 0)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={tprt(locale, "prt.form.reason")} htmlFor="prt-reason">
            <input id="prt-reason" type="text" dir="auto" className={HUB_INPUT} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <Field label={tprt(locale, "prt.form.notes")} htmlFor="prt-notes">
            <input id="prt-notes" type="text" dir="auto" className={HUB_INPUT} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>

        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--am-danger-600)]">
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {error}
          </p>
        ) : null}
      </div>
    </ModalDialog>
  );
}
