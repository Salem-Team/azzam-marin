"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Download, Plus, Upload } from "lucide-react";

import { listApAgingRows } from "@/lib/accounts-payable";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { buildPurchaseMatchLines } from "@/lib/purchase-invoice-matching";
import {
  createPurchaseInvoice,
  postPurchaseInvoice,
  purchaseInvoiceTotal,
  PurchaseInvoiceError,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import {
  getPurchaseOrderById,
  usePurchaseOrders,
} from "@/lib/purchase-orders-store";
import {
  purchaseInvoiceDetailsHref,
  receiptsPaymentsHref,
} from "@/lib/record-routes";
import { createSubmitLock } from "@/lib/submit-lock";
import { getSupplierById, useSuppliers } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";
import type { PurchaseInvoiceFormValues } from "@/types/purchase-invoice";

function Inner() {
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const submitLock = useRef(createSubmitLock());
  const autoOpenedPo = useRef<string | null>(null);
  const invoices = usePurchaseInvoices();
  const suppliers = useSuppliers();
  const orders = usePurchaseOrders();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [importOpen, setImportOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [supplierId, setSupplierId] = useState("");
  const [purchaseOrderId, setPurchaseOrderId] = useState("");
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(todayIsoDate());
  const [dueDate, setDueDate] = useState(todayIsoDate());
  const [currency, setCurrency] = useState<"USD" | "EGP">("USD");
  const requestedPoId = searchParams.get("po")?.trim() ?? "";
  const highlightId = searchParams.get("pi")?.trim() ?? "";

  const filtered = useMemo(
    () =>
      invoices.filter((inv) => {
        if (period && !isoDateInRange(inv.invoiceDate, period)) return false;
        return true;
      }),
    [invoices, period],
  );

  const eligiblePos = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.supplierId === supplierId &&
          (o.status === "approved" ||
            o.status === "partially_received" ||
            o.status === "received"),
      ),
    [orders, supplierId],
  );

  const matchLines = useMemo(
    () =>
      purchaseOrderId ? buildPurchaseMatchLines(purchaseOrderId) : [],
    // invoices subscription invalidates reserved qty when drafts change
    // eslint-disable-next-line react-hooks/exhaustive-deps -- invoices drives rematch
    [purchaseOrderId, invoices],
  );

  const aging = useMemo(
    () => listApAgingRows(),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- invoices drives aging
    [invoices],
  );

  function openCreateForPo(poId: string) {
    const po = getPurchaseOrderById(poId);
    if (!po) return false;
    setSupplierId(po.supplierId);
    setPurchaseOrderId(po.id);
    setCurrency(po.currency === "EGP" ? "EGP" : "USD");
    setInvoiceDate(todayIsoDate());
    setDueDate(todayIsoDate());
    setSupplierInvoiceNumber("");
    setCreateOpen(true);
    return true;
  }

  useEffect(() => {
    if (!requestedPoId) {
      autoOpenedPo.current = null;
      return;
    }
    if (autoOpenedPo.current === requestedPoId) return;
    const opened = openCreateForPo(requestedPoId);
    if (!opened) return;
    autoOpenedPo.current = requestedPoId;
    router.replace("/purchase-invoices", { scroll: false });
  }, [requestedPoId, router, orders]);

  useEffect(() => {
    if (!highlightId) return;
    const el = document.querySelector(`[data-pi-id="${highlightId}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [highlightId, invoices]);

  function exportCsv() {
    const lines = [
      "number,supplier,po,date,due,status,currency,total,outstanding",
    ];
    for (const inv of filtered) {
      const s = getSupplierById(inv.supplierId);
      lines.push(
        [
          inv.number,
          s?.code ?? inv.supplierId,
          getPurchaseOrderById(inv.purchaseOrderId)?.number ??
            inv.purchaseOrderId,
          inv.invoiceDate,
          inv.dueDate,
          inv.status,
          inv.currency,
          String(purchaseInvoiceTotal(inv)),
          String(inv.outstandingAmount),
        ].join(","),
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "purchase-invoices.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.push(tif(locale, "cb.toast.exported"));
  }

  function submitCreate() {
    try {
      const po = getPurchaseOrderById(purchaseOrderId);
      if (!po) throw new PurchaseInvoiceError("unknown-po");
      const grIds = listGoodsReceipts()
        .filter((g) => g.purchaseOrderId === po.id)
        .map((g) => g.id);
      const lines: PurchaseInvoiceFormValues["lines"] = matchLines
        .filter((l) => l.remainingInvoiceableQty > 0)
        .map((l) => ({
          itemId: l.itemId,
          quantity: String(l.remainingInvoiceableQty),
          unitPrice: String(l.poUnitPrice),
        }));
      if (!lines.length) throw new PurchaseInvoiceError("no-lines");
      const created = createPurchaseInvoice({
        supplierId,
        purchaseOrderId,
        goodsReceiptIds: grIds,
        supplierInvoiceNumber,
        invoiceDate,
        dueDate,
        currency,
        notes: "",
        lines,
      });
      setCreateOpen(false);
      toast.push(to(locale, "ops.saveSuccess"));
      return created;
    } catch (e) {
      toast.push(
        e instanceof PurchaseInvoiceError ? e.code : to(locale, "ops.saveError"),
        "error",
      );
      return null;
    }
  }

  function post(id: string) {
    if (!submitLock.current.tryAcquire()) return;
    try {
      postPurchaseInvoice(id);
      toast.push(tif(locale, "pi.post"));
    } catch (e) {
      toast.push(
        e instanceof PurchaseInvoiceError ? e.code : to(locale, "ops.saveError"),
        "error",
      );
    } finally {
      submitLock.current.release();
    }
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{tif(locale, "pi.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tif(locale, "cb.import")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={exportCsv}
          >
            <Download className="size-3.5" aria-hidden />
            {tif(locale, "cb.export")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="size-3.5" aria-hidden />
            {tif(locale, "pi.add")}
          </button>
        </div>
      </div>

      <PageSurface fill={false}>
        {filtered.length === 0 ? (
          <p className="px-4 py-8 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tif(locale, "pi.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2 text-start">{tif(locale, "bal.code")}</th>
                  <th className="px-3 py-2 text-start">{tif(locale, "bal.name")}</th>
                  <th className="px-3 py-2 text-start">PO</th>
                  <th className="px-3 py-2 text-start">{tif(locale, "pi.due")}</th>
                  <th className="px-3 py-2 text-end">{tif(locale, "bal.balance")}</th>
                  <th className="px-3 py-2 text-start">{tif(locale, "bal.code")}</th>
                  <th className="px-3 py-2 text-end" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => {
                  const s = getSupplierById(inv.supplierId);
                  const po = getPurchaseOrderById(inv.purchaseOrderId);
                  return (
                    <tr
                      key={inv.id}
                      data-pi-id={inv.id}
                      className="border-t border-[var(--am-border-default)]"
                    >
                      <td className="px-3 py-2 font-mono font-semibold" dir="ltr">
                        <Link
                          href={purchaseInvoiceDetailsHref(inv.id)}
                          className="text-[var(--am-interactive)] hover:underline"
                        >
                          {inv.number}
                        </Link>
                      </td>
                      <td className="px-3 py-2">
                        {locale === "ar" ? s?.nameAr : s?.nameEn}
                      </td>
                      <td className="px-3 py-2 font-mono" dir="ltr">
                        {po?.number ?? inv.purchaseOrderId}
                      </td>
                      <td className="px-3 py-2" dir="ltr">
                        {formatIsoDate(inv.dueDate, locale)}
                      </td>
                      <td className="px-3 py-2 text-end" dir="ltr">
                        {formatMoney(
                          inv.status === "posted"
                            ? inv.outstandingAmount
                            : purchaseInvoiceTotal(inv),
                          inv.currency,
                          locale,
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge
                          tone={
                            inv.status === "posted"
                              ? "approved"
                              : inv.status === "void"
                                ? "out"
                                : "pending"
                          }
                          label={inv.status}
                        />
                      </td>
                      <td className="px-3 py-2 text-end">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {inv.status === "draft" ? (
                            <button
                              type="button"
                              className="am-btn am-btn--secondary am-btn--sm"
                              onClick={() => post(inv.id)}
                            >
                              {tif(locale, "pi.post")}
                            </button>
                          ) : null}
                          {inv.status === "posted" &&
                          inv.outstandingAmount > 0.009 ? (
                            <Link
                              href={receiptsPaymentsHref({
                                create: "payment",
                                purchaseInvoiceId: inv.id,
                              })}
                              className="am-btn am-btn--secondary am-btn--sm"
                            >
                              {tif(locale, "pi.pay")}
                            </Link>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </PageSurface>

      <PageSurface fill={false} className="!shadow-none">
        <h2 className="px-4 pt-3 text-[13px] font-semibold">
          {tif(locale, "pi.agingTitle")}
        </h2>
        {aging.length === 0 ? (
          <p className="px-4 py-6 text-[12.5px] text-[var(--am-text-secondary)]">
            —
          </p>
        ) : (
          <div className="overflow-x-auto px-2 pb-3">
            <table className="w-full min-w-[40rem] text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-2 py-2 text-start">Invoice</th>
                  <th className="px-2 py-2 text-start">Supplier</th>
                  <th className="px-2 py-2 text-start">{tif(locale, "pi.due")}</th>
                  <th className="px-2 py-2 text-start">Bucket</th>
                  <th className="px-2 py-2 text-end">{tif(locale, "bal.balance")}</th>
                </tr>
              </thead>
              <tbody>
                {aging.map((row) => (
                  <tr
                    key={row.invoiceId}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-2 py-2 font-mono" dir="ltr">
                      {row.invoiceNumber}
                    </td>
                    <td className="px-2 py-2">
                      {locale === "ar"
                        ? row.supplierNameAr
                        : row.supplierNameEn}
                    </td>
                    <td className="px-2 py-2" dir="ltr">
                      {formatIsoDate(row.dueDate, locale)}
                    </td>
                    <td className="px-2 py-2 font-mono" dir="ltr">
                      {row.bucket}
                    </td>
                    <td className="px-2 py-2 text-end" dir="ltr">
                      {formatMoney(
                        row.outstandingAmount,
                        row.currency,
                        locale,
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PageSurface>

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tif(locale, "cb.import")}
      >
        <p className="text-[13px]">{tif(locale, "cb.importUnavailable")}</p>
      </ModalDialog>

      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={tif(locale, "pi.add")}
      >
        <div className="grid gap-3">
          <label className="grid gap-1 text-[12px]">
            {tif(locale, "pi.supplier")}
            <select
              className="am-input"
              value={supplierId}
              onChange={(e) => {
                setSupplierId(e.target.value);
                setPurchaseOrderId("");
              }}
            >
              <option value="">—</option>
              {suppliers
                .filter(
                  (s) =>
                    (s.nameEn?.trim().length ?? 0) >= 3 &&
                    (s.code?.trim().length ?? 0) >= 2,
                )
                .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {locale === "ar" ? s.nameAr : s.nameEn}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-[12px]">
            {tif(locale, "pi.po")}
            <select
              className="am-input"
              value={purchaseOrderId}
              onChange={(e) => setPurchaseOrderId(e.target.value)}
            >
              <option value="">—</option>
              {eligiblePos.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.number}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-[12px]">
            {tif(locale, "pi.supplierInv")}
            <input
              className="am-input"
              value={supplierInvoiceNumber}
              onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-[12px]">
              {tif(locale, "pi.date")}
              <input
                type="date"
                className="am-input"
                dir="ltr"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
              />
            </label>
            <label className="grid gap-1 text-[12px]">
              {tif(locale, "pi.due")}
              <input
                type="date"
                className="am-input"
                dir="ltr"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </label>
          </div>
          <label className="grid gap-1 text-[12px]">
            {tif(locale, "cb.currency")}
            <select
              className="am-input"
              value={currency}
              onChange={(e) =>
                setCurrency(e.target.value === "EGP" ? "EGP" : "USD")
              }
            >
              <option value="USD">USD</option>
              <option value="EGP">EGP</option>
            </select>
          </label>
          {matchLines.length > 0 ? (
            <div className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-2">
              <p className="mb-2 text-[12px] font-semibold">
                {tif(locale, "pi.match")}
              </p>
              <ul className="space-y-1 text-[11.5px] text-[var(--am-text-secondary)]">
                {matchLines.map((l) => (
                  <li key={l.itemId} dir="ltr">
                    {l.itemCode}: ordered {l.orderedQty} / recv {l.receivedQty} /
                    inv {l.invoicedQty} / remain {l.remainingInvoiceableQty} (
                    {l.matchState})
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <button
            type="button"
            className="am-btn am-btn--primary"
            onClick={submitCreate}
          >
            {to(locale, "ops.save")}
          </button>
        </div>
      </ModalDialog>
    </PageFrame>
  );
}

export function PurchaseInvoicesDirectory() {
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
        <Inner />
      </Suspense>
    </ToastProvider>
  );
}
