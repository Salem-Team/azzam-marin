"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Download, Plus, Upload } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  publishTransactionFeedback,
  TransactionFeedbackHistoryButton,
} from "@/components/ui/transaction-feedback";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { buildGoodsReceiptDocument } from "@/lib/build-document-models";
import { to, toCount } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { formatIsoDate } from "@/lib/format";
import {
  createGoodsReceipt,
  GoodsReceiptError,
  useGoodsReceipts,
  type GoodsReceiptFormValues,
  type GoodsReceiptRecord,
} from "@/lib/goods-receipts-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { getItemById } from "@/lib/items-store";
import { listRowClassName } from "@/lib/list-row-highlight";
import {
  getPurchaseOrderById,
  outstandingQty,
  usePurchaseOrders,
} from "@/lib/purchase-orders-store";
import {
  purchaseInvoicesHref,
  purchaseOrderDetailsHref,
} from "@/lib/record-routes";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function exportGoodsReceiptsCsv(
  rows: readonly GoodsReceiptRecord[],
  locale: import("@/types/i18n").Locale,
): string {
  const headers =
    locale === "ar"
      ? ["الرقم", "أمر الشراء", "المخزن", "التاريخ", "البنود"]
      : ["Number", "Purchase order", "Warehouse", "Date", "Lines"];
  const lines = [headers.map(csvCell).join(",")];
  for (const r of rows) {
    const po = getPurchaseOrderById(r.purchaseOrderId);
    lines.push(
      [
        r.number,
        po?.number ?? r.purchaseOrderId,
        r.warehouseId,
        r.receiptDate,
        String(r.lines.length),
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return lines.join("\n");
}

function newClientRequestId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `gr-req-${Date.now()}`;
}

function GoodsReceiptsInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const submitLock = useRef(createSubmitLock());
  const autoOpenedPo = useRef<string | null>(null);
  const searchParams = useSearchParams();
  const receipts = useGoodsReceipts();
  const orders = usePurchaseOrders();
  const warehouses = useWarehouses();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [open, setOpen] = useState(false);
  const [importNote, setImportNote] = useState(false);
  const [error, setError] = useState("");
  const [clientRequestId, setClientRequestId] = useState("");
  const requestedPoId = searchParams.get("po")?.trim() ?? "";
  const highlightId = searchParams.get("gr")?.trim() ?? "";
  const [form, setForm] = useState<GoodsReceiptFormValues>({
    purchaseOrderId: "",
    warehouseId: "",
    receiptDate: todayIsoDate(),
    notes: "",
    lines: [],
  });

  const receivableOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === "approved" ||
          o.status === "partially_received" ||
          (o.status === "received" &&
            o.lines.some((l) => outstandingQty(l) > 0)),
      ),
    [orders],
  );

  const selectedPo = form.purchaseOrderId
    ? getPurchaseOrderById(form.purchaseOrderId)
    : undefined;

  const activeWarehouses = warehouses.filter((w) => w.status === "active");

  const filtered = useMemo(() => {
    return [...receipts]
      .filter((r) => {
        if (
          highlightId &&
          (r.id === highlightId || r.number === highlightId)
        ) {
          return true;
        }
        if (period && !isoDateInRange(r.receiptDate, period)) return false;
        return true;
      })
      .sort((a, b) => b.receiptDate.localeCompare(a.receiptDate));
  }, [receipts, period, highlightId]);

  const hasPositiveQty = form.lines.some((l) => {
    const q = Number(l.quantity);
    return Number.isFinite(q) && q > 0;
  });

  useEffect(() => {
    if (!highlightId) return;
    const el = document.querySelector(`[data-gr-id="${highlightId}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [highlightId, filtered]);

  function seedForm(poId: string, prefillRemaining = true) {
    const po = getPurchaseOrderById(poId);
    const wh =
      (po?.warehouseId &&
        activeWarehouses.find((w) => w.id === po.warehouseId)) ||
      activeWarehouses[0];
    setForm({
      purchaseOrderId: po?.id ?? "",
      warehouseId: wh?.id ?? "",
      receiptDate: todayIsoDate(),
      notes: "",
      lines:
        po?.lines
          .filter((l) => outstandingQty(l) > 0)
          .map((l) => ({
            itemId: l.itemId,
            quantity: prefillRemaining ? String(outstandingQty(l)) : "",
          })) ?? [],
    });
    setClientRequestId(newClientRequestId());
    setError("");
  }

  function openCreate(poId?: string) {
    const first =
      (poId ? getPurchaseOrderById(poId) : undefined) ??
      receivableOrders.find((o) => o.lines.some((l) => outstandingQty(l) > 0));
    seedForm(first?.id ?? "", true);
    setOpen(true);
  }

  const deepLinkPo = receivableOrders.find((o) => o.id === requestedPoId);

  useEffect(() => {
    if (!requestedPoId) {
      autoOpenedPo.current = null;
      return;
    }
    if (!deepLinkPo) return;
    if (autoOpenedPo.current === requestedPoId) return;
    autoOpenedPo.current = requestedPoId;
    seedForm(deepLinkPo.id, true);
    setOpen(true);
    // Strip ?po= after opening so refresh does not re-open an empty dialog after receive.
    router.replace("/goods-receipts", { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open once per deep-link id
  }, [requestedPoId, deepLinkPo?.id]);

  function onPoChange(poId: string) {
    seedForm(poId, true);
  }

  function setLineQty(itemId: string, quantity: string) {
    setForm((f) => ({
      ...f,
      lines: f.lines.map((l) =>
        l.itemId === itemId ? { ...l, quantity } : l,
      ),
    }));
  }

  function fillRemaining() {
    if (!selectedPo) return;
    setForm((f) => ({
      ...f,
      lines: f.lines.map((l) => {
        const poLine = selectedPo.lines.find((p) => p.itemId === l.itemId);
        return {
          ...l,
          quantity: poLine ? String(outstandingQty(poLine)) : l.quantity,
        };
      }),
    }));
  }

  function clearQty() {
    setForm((f) => ({
      ...f,
      lines: f.lines.map((l) => ({ ...l, quantity: "" })),
    }));
  }

  function mapError(code: string): string {
    switch (code) {
      case "over-receipt":
        return to(locale, "po.overReceipt");
      case "lines-required":
        return to(locale, "gr.error.linesRequired");
      case "duplicate-line-item":
        return to(locale, "gr.error.duplicateLine");
      case "po-not-receivable":
        return to(locale, "gr.error.poNotReceivable");
      default:
        return to(locale, "ops.saveError");
    }
  }

  function save() {
    if (!submitLock.current.tryAcquire()) return;
    if (!hasPositiveQty) {
      const msg = to(locale, "gr.saveDisabled");
      setError(msg);
      toast.push(msg, "error");
      submitLock.current.release();
      return;
    }
    try {
      const beforePo = getPurchaseOrderById(form.purchaseOrderId);
      const orderedQty =
        beforePo?.lines.reduce((sum, l) => sum + l.quantity, 0) ?? 0;
      const receivedThis = form.lines.reduce((sum, l) => {
        const q = Number(l.quantity);
        return sum + (Number.isFinite(q) && q > 0 ? q : 0);
      }, 0);

      const record = createGoodsReceipt({
        ...form,
        clientRequestId,
      });

      const afterPo = getPurchaseOrderById(form.purchaseOrderId);
      const remainingQty =
        afterPo?.lines.reduce((sum, l) => sum + outstandingQty(l), 0) ?? 0;

      const msg =
        remainingQty <= 1e-9
          ? toCount(locale, "gr.successComplete", {
              received: receivedThis,
            })
          : toCount(locale, "gr.successDetail", {
              received: receivedThis,
              ordered: orderedQty,
              remaining: remainingQty,
            });

      toast.push(msg, "success", { durationMs: 1800 });
      publishTransactionFeedback({
        tone: "success",
        sticky: true,
        titleEn:
          remainingQty <= 1e-9
            ? "Goods receipt complete — stock updated"
            : "Partial goods receipt — stock updated",
        titleAr:
          remainingQty <= 1e-9
            ? "اكتمل استلام البضاعة وتحديث المخزون"
            : "استلام جزئي — تم تحديث المخزون",
        reference: record.number,
        entityType: "goods-receipt",
        entityId: record.id,
        detailEn: toCount("en", remainingQty <= 1e-9 ? "gr.successComplete" : "gr.successDetail", {
          received: receivedThis,
          ordered: orderedQty,
          remaining: remainingQty,
        }),
        detailAr: toCount("ar", remainingQty <= 1e-9 ? "gr.successComplete" : "gr.successDetail", {
          received: receivedThis,
          ordered: orderedQty,
          remaining: remainingQty,
        }),
        actions: [
          {
            id: "view-po",
            labelEn: to("en", "gr.nextViewPo"),
            labelAr: to("ar", "gr.nextViewPo"),
            href: purchaseOrderDetailsHref(record.purchaseOrderId),
          },
          {
            id: "invoice",
            labelEn: to("en", "gr.nextCreateInvoice"),
            labelAr: to("ar", "gr.nextCreateInvoice"),
            href: purchaseInvoicesHref({ po: record.purchaseOrderId }),
            primary: true,
          },
          {
            id: "stock",
            labelEn: to("en", "gr.nextViewStock"),
            labelAr: to("ar", "gr.nextViewStock"),
            href: "/stock-movements",
          },
          ...(remainingQty > 1e-9
            ? [
                {
                  id: "receive-more",
                  labelEn: to("en", "po.receiveGoods"),
                  labelAr: to("ar", "po.receiveGoods"),
                  href: `/goods-receipts?po=${encodeURIComponent(record.purchaseOrderId)}`,
                  dismissOnNavigate: true,
                },
              ]
            : []),
        ],
      });
      setOpen(false);
      setClientRequestId(newClientRequestId());
    } catch (err) {
      const code =
        err instanceof GoodsReceiptError
          ? err.code
          : err instanceof Error
            ? err.message
            : "unknown";
      const msg = mapError(code);
      setError(msg);
      toast.push(msg, "error", { persistent: true });
      publishTransactionFeedback({
        tone: "error",
        sticky: true,
        titleEn: "Goods receipt failed",
        titleAr: "فشل استلام البضاعة",
        detailEn: msg,
        detailAr: msg,
        actions: [
          { id: "dismiss", labelEn: "Dismiss", labelAr: "إغلاق" },
        ],
      });
    } finally {
      submitLock.current.release();
    }
  }

  function handleExport() {
    const csv = exportGoodsReceiptsCsv(filtered, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-goods-receipts-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(to(locale, "gr.toast.exported"));
  }

  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{to(locale, "gr.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <TransactionFeedbackHistoryButton />
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={() => setImportNote(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {to(locale, "gr.import")}
          </button>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={handleExport}
            disabled={filtered.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {to(locale, "gr.export")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary am-focus-ring"
            onClick={() => openCreate()}
            disabled={!receivableOrders.length || !activeWarehouses.length}
          >
            <Plus className="size-3.5" aria-hidden />
            {to(locale, "gr.add")}
          </button>
        </div>
      </div>

      <PageSurface fill={false} className="overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {to(locale, "gr.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5">{to(locale, "po.number")}</th>
                  <th className="px-3 py-2.5">{to(locale, "gr.po")}</th>
                  <th className="px-3 py-2.5">{to(locale, "gr.warehouse")}</th>
                  <th className="px-3 py-2.5">{to(locale, "gr.date")}</th>
                  <th className="px-3 py-2.5">{to(locale, "gr.lines")}</th>
                  <th className="px-3 py-2.5">{to(locale, "ops.export")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const po = getPurchaseOrderById(r.purchaseOrderId);
                  const wh = warehouses.find((w) => w.id === r.warehouseId);
                  const highlighted =
                    highlightId === r.id || highlightId === r.number;
                  return (
                    <tr
                      key={r.id}
                      data-gr-id={r.id}
                      className={listRowClassName(highlighted)}
                    >
                      <td className="px-3 py-2.5 font-mono" dir="ltr">
                        {r.number}
                      </td>
                      <td className="px-3 py-2.5 font-mono" dir="ltr">
                        {po ? (
                          <Link
                            href={purchaseOrderDetailsHref(po.id)}
                            className="font-semibold text-[var(--am-blue-700)] hover:underline"
                          >
                            {po.number}
                          </Link>
                        ) : (
                          r.purchaseOrderId
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        {wh
                          ? locale === "ar"
                            ? wh.nameAr
                            : wh.nameEn
                          : r.warehouseId}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap" dir="ltr">
                        {formatIsoDate(r.receiptDate, locale)}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                        {r.lines.length}
                      </td>
                      <td className="px-3 py-2.5">
                        <DocumentExportMenu
                          compact
                          getModel={() =>
                            buildGoodsReceiptDocument(r, locale)
                          }
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </PageSurface>

      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        title={to(locale, "gr.add")}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
              onClick={() => setOpen(false)}
            >
              {to(locale, "ops.cancel")}
            </button>
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              onClick={save}
              disabled={!hasPositiveQty || !form.warehouseId}
            >
              {to(locale, "ops.save")}
            </button>
          </div>
        }
      >
        <div className="grid gap-3">
          {error ? (
            <p className="text-[12.5px] font-medium text-[var(--am-danger-600)]">
              {error}
            </p>
          ) : null}
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {to(locale, "gr.po")}
            </span>
            <select
              className={inputClass}
              value={form.purchaseOrderId}
              onChange={(e) => onPoChange(e.target.value)}
            >
              {receivableOrders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.number}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {to(locale, "gr.warehouse")}
            </span>
            <select
              className={inputClass}
              value={form.warehouseId}
              onChange={(e) =>
                setForm({ ...form, warehouseId: e.target.value })
              }
            >
              {activeWarehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {locale === "ar" ? w.nameAr : w.nameEn}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {to(locale, "gr.date")}
            </span>
            <input
              type="date"
              className={inputClass}
              dir="ltr"
              value={form.receiptDate}
              onChange={(e) =>
                setForm({ ...form, receiptDate: e.target.value })
              }
            />
          </label>

          {selectedPo ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12px] font-bold text-[var(--am-text-primary)]">
                  {to(locale, "po.lines")}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="am-focus-ring h-8 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-2.5 text-[11.5px] font-semibold"
                    onClick={fillRemaining}
                  >
                    {to(locale, "gr.fillRemaining")}
                  </button>
                  <button
                    type="button"
                    className="am-focus-ring h-8 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-2.5 text-[11.5px] font-semibold"
                    onClick={clearQty}
                  >
                    {to(locale, "gr.clearQty")}
                  </button>
                </div>
              </div>
              {form.lines.length === 0 ? (
                <p className="text-[12.5px] text-[var(--am-text-secondary)]">
                  {to(locale, "gr.nothingOutstanding")}
                </p>
              ) : (
                form.lines.map((line) => {
                  const poLine = selectedPo.lines.find(
                    (l) => l.itemId === line.itemId,
                  );
                  const item = getItemById(line.itemId);
                  const out = poLine ? outstandingQty(poLine) : 0;
                  const ordered = poLine?.quantity ?? 0;
                  const already = poLine?.receivedQty ?? 0;
                  return (
                    <div
                      key={line.itemId}
                      className="grid gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-2 sm:grid-cols-[minmax(0,1fr)_7rem]"
                    >
                      <div>
                        <p className="text-[12.5px] font-semibold">
                          {item
                            ? locale === "ar"
                              ? item.nameAr
                              : item.nameEn
                            : line.itemId}
                        </p>
                        <p
                          className="mt-0.5 text-[11px] text-[var(--am-text-secondary)]"
                          dir="ltr"
                        >
                          {to(locale, "gr.ordered")}: {ordered} ·{" "}
                          {to(locale, "gr.alreadyReceived")}: {already} ·{" "}
                          {to(locale, "po.outstanding")}: {out}
                        </p>
                      </div>
                      <label className="block">
                        <span className="mb-1 block text-[10.5px] font-semibold text-[var(--am-text-secondary)]">
                          {to(locale, "gr.qtyToReceive")}
                        </span>
                        <input
                          className={inputClass}
                          dir="ltr"
                          inputMode="decimal"
                          placeholder={String(out)}
                          max={out}
                          value={line.quantity}
                          onChange={(e) =>
                            setLineQty(line.itemId, e.target.value)
                          }
                        />
                      </label>
                    </div>
                  );
                })
              )}
            </div>
          ) : null}
        </div>
      </ModalDialog>

      <ModalDialog
        open={importNote}
        onClose={() => setImportNote(false)}
        title={to(locale, "gr.import")}
        footer={
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
            onClick={() => setImportNote(false)}
          >
            {to(locale, "ops.cancel")}
          </button>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {to(locale, "gr.importUnavailable")}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

export function GoodsReceiptsDirectory() {
  return (
    <ToastProvider>
      <Suspense
        fallback={
          <PageFrame>
            <PageSurface fill={false} className="min-h-[160px] animate-pulse">
              <span className="sr-only">Loading</span>
            </PageSurface>
          </PageFrame>
        }
      >
        <GoodsReceiptsInner />
      </Suspense>
    </ToastProvider>
  );
}
