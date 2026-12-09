"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Download, Plus, Upload } from "lucide-react";

import { listApAgingRows } from "@/lib/accounts-payable";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { PurchaseInvoiceCreateDialog } from "@/components/purchasing/purchase-invoice-create-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  publishTransactionFeedback,
  TransactionFeedbackHistoryButton,
} from "@/components/ui/transaction-feedback";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { purchaseInvoiceErrorMessage, tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { useStaleFormGuard } from "@/hooks/use-stale-form-guard";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { useItems } from "@/lib/items-store";
import {
  postPurchaseInvoice,
  purchaseInvoiceCanReceiveGoods,
  purchaseInvoiceTotal,
  PurchaseInvoiceError,
  PURCHASE_INVOICES_STORAGE_KEY,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import { getPurchaseOrderById } from "@/lib/purchase-orders-store";
import {
  goodsReceiptsHref,
  purchaseInvoiceDetailsHref,
  receiptsPaymentsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import { createSubmitLock } from "@/lib/submit-lock";
import { getSupplierById, useSuppliers } from "@/lib/suppliers-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";

function Inner() {
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const submitLock = useRef(createSubmitLock());
  const autoOpenedPo = useRef<string | null>(null);
  const autoOpenedCreate = useRef(false);
  const invoices = usePurchaseInvoices();
  const cashboxes = useCashboxes();
  const bankAccounts = useBankAccounts();
  const suppliers = useSuppliers();
  const items = useItems();
  const warehouses = useWarehouses();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [importOpen, setImportOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createPoId, setCreatePoId] = useState("");
  const requestedPoId = searchParams.get("po")?.trim() ?? "";
  const highlightId = searchParams.get("pi")?.trim() ?? "";
  const createRequested = searchParams.get("create") === "1";
  const { externalUpdate, acknowledgeExternal, isStaleForSave } =
    useStaleFormGuard(PURCHASE_INVOICES_STORAGE_KEY, createOpen);

  const filtered = useMemo(
    () =>
      invoices.filter((inv) => {
        if (period && !isoDateInRange(inv.invoiceDate, period)) return false;
        return true;
      }),
    [invoices, period],
  );

  const aging = useMemo(
    () => listApAgingRows(),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- invoices drives aging
    [invoices],
  );

  function openCreateBlank() {
    setCreatePoId("");
    setCreateOpen(true);
  }

  function openCreateForPo(poId: string) {
    const po = getPurchaseOrderById(poId);
    if (!po) return false;
    setCreatePoId(po.id);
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
  }, [requestedPoId, router]);

  useEffect(() => {
    if (!createRequested || requestedPoId) return;
    if (autoOpenedCreate.current) return;
    autoOpenedCreate.current = true;
    openCreateBlank();
    router.replace("/purchase-invoices", { scroll: false });
  }, [createRequested, requestedPoId, router]);

  useEffect(() => {
    if (!highlightId) return;
    const el = document.querySelector(`[data-pi-id="${highlightId}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [highlightId, invoices]);

  function treasuryLabel(inv: PurchaseInvoiceRecord): string {
    if (inv.cashboxId) {
      const box = cashboxes.find((row) => row.id === inv.cashboxId);
      if (!box) return inv.cashboxId;
      return `${box.code} — ${locale === "ar" ? box.nameAr : box.nameEn}`;
    }
    if (inv.bankAccountId) {
      const account = bankAccounts.find((row) => row.id === inv.bankAccountId);
      if (!account) return inv.bankAccountId;
      return `${account.code} — ${locale === "ar" ? account.nameAr : account.nameEn}`;
    }
    return "—";
  }

  function exportCsv() {
    const lines = [
      "number,supplier,po,origin,treasury,payment,date,due,status,currency,total,outstanding",
    ];
    for (const inv of filtered) {
      const s = getSupplierById(inv.supplierId);
      lines.push(
        [
          inv.number,
          s?.code ?? inv.supplierId,
          getPurchaseOrderById(inv.purchaseOrderId)?.number ??
            inv.purchaseOrderId,
          inv.origin,
          treasuryLabel(inv).replaceAll(",", " "),
          inv.paymentMethod,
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

  function handleCreated(created: PurchaseInvoiceRecord) {
    const po = getPurchaseOrderById(created.purchaseOrderId);
    const total = purchaseInvoiceTotal(created);
    toast.push(to(locale, "ops.saveSuccess"), "success", {
      durationMs: 1800,
    });
    publishTransactionFeedback({
      tone: "success",
      sticky: true,
      titleEn: "Purchase invoice draft created",
      titleAr: "تم إنشاء مسودة فاتورة الشراء",
      reference: created.number,
      entityType: "purchase-invoice",
      entityId: created.id,
      detailEn: [
        po ? `Linked PO: ${po.number}` : null,
        `Total: ${formatMoney(total, created.currency, "en")}`,
        "Inventory was not increased — receive goods next.",
        "Post the invoice when ready to update AP.",
      ]
        .filter(Boolean)
        .join("\n"),
      detailAr: [
        po ? `أمر الشراء المرتبط: ${po.number}` : null,
        `الإجمالي: ${formatMoney(total, created.currency, "ar")}`,
        "لم يُزد المخزون — استلم البضائع بعد ذلك.",
        "رحّل الفاتورة عند الجاهزية لتحديث ذمم المورد.",
      ]
        .filter(Boolean)
        .join("\n"),
      actions: [
        {
          id: "view",
          labelEn: "View invoice",
          labelAr: "عرض الفاتورة",
          href: purchaseInvoiceDetailsHref(created.id),
          primary: true,
        },
        ...(purchaseInvoiceCanReceiveGoods(created)
          ? [
              {
                id: "receive",
                labelEn: "Receive goods",
                labelAr: "استلام البضائع",
                href: goodsReceiptsHref({ po: created.purchaseOrderId }),
              },
            ]
          : []),
        {
          id: "list",
          labelEn: "Stay on list",
          labelAr: "البقاء في القائمة",
        },
      ],
    });
  }

  function post(id: string) {
    if (!submitLock.current.tryAcquire()) return;
    try {
      const posted = postPurchaseInvoice(id);
      const supplier = getSupplierById(posted.supplierId);
      const total = purchaseInvoiceTotal(posted);
      toast.push(tif(locale, "pi.post"), "success", { durationMs: 1800 });
      publishTransactionFeedback({
        tone: "success",
        sticky: true,
        titleEn: "Purchase invoice posted",
        titleAr: "تم ترحيل فاتورة الشراء",
        reference: posted.number,
        entityType: "purchase-invoice",
        entityId: posted.id,
        detailEn: [
          `Supplier: ${supplier ? supplier.nameEn : posted.supplierId}`,
          `Outstanding: ${formatMoney(posted.outstandingAmount, posted.currency, "en")}`,
          `Total: ${formatMoney(total, posted.currency, "en")}`,
          `Treasury: ${treasuryLabel(posted)}`,
          posted.settlementPaymentId
            ? "Settled from that account."
            : "Account is saved for a later payment.",
          "Stock was not increased again.",
        ].join("\n"),
        detailAr: [
          `المورد: ${supplier ? supplier.nameAr : posted.supplierId}`,
          `المتبقي: ${formatMoney(posted.outstandingAmount, posted.currency, "ar")}`,
          `الإجمالي: ${formatMoney(total, posted.currency, "ar")}`,
          `الخزينة: ${treasuryLabel(posted)}`,
          posted.settlementPaymentId
            ? "تم السداد من هذا الحساب."
            : "الحساب محفوظ لسداد لاحق.",
          "لم يُزد المخزون مرة أخرى.",
        ].join("\n"),
        actions: [
          {
            id: "view",
            labelEn: "View invoice",
            labelAr: "عرض الفاتورة",
            href: purchaseInvoiceDetailsHref(posted.id),
          },
          ...(purchaseInvoiceCanReceiveGoods(posted)
            ? [
                {
                  id: "receive",
                  labelEn: "Receive goods",
                  labelAr: "استلام البضائع",
                  href: goodsReceiptsHref({ po: posted.purchaseOrderId }),
                },
              ]
            : []),
          {
            id: "pay",
            labelEn: "Pay supplier",
            labelAr: "سداد المورد",
            href: receiptsPaymentsHref({
              create: "payment",
              purchaseInvoiceId: posted.id,
            }),
            primary: true,
          },
          {
            id: "supplier",
            labelEn: "Supplier statement",
            labelAr: "كشف حساب المورد",
            href: supplierDetailsHref(posted.supplierId, { tab: "statement" }),
          },
        ],
      });
    } catch (e) {
      toast.push(
        e instanceof PurchaseInvoiceError
          ? purchaseInvoiceErrorMessage(locale, e.code)
          : to(locale, "ops.saveError"),
        "error",
        { persistent: true },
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
          <TransactionFeedbackHistoryButton />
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
            onClick={openCreateBlank}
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
                  <th className="px-3 py-2 text-start">
                    {tif(locale, "bal.code")}
                  </th>
                  <th className="px-3 py-2 text-start">
                    {tif(locale, "bal.name")}
                  </th>
                  <th className="px-3 py-2 text-start">{tif(locale, "pi.po")}</th>
                  <th className="px-3 py-2 text-start">
                    {locale === "ar" ? "المصدر" : "Origin"}
                  </th>
                  <th className="px-3 py-2 text-start">
                    {tif(locale, "pi.treasury")}
                  </th>
                  <th className="px-3 py-2 text-start">{tif(locale, "pi.due")}</th>
                  <th className="px-3 py-2 text-end">
                    {tif(locale, "bal.balance")}
                  </th>
                  <th className="px-3 py-2 text-start">
                    {tif(locale, "bal.code")}
                  </th>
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
                      <td
                        className="px-3 py-2 font-mono font-semibold"
                        dir="ltr"
                      >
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
                      <td className="px-3 py-2">
                        {tif(
                          locale,
                          inv.origin === "direct"
                            ? "pi.origin.direct"
                            : "pi.origin.matched",
                        )}
                      </td>
                      <td className="px-3 py-2">{treasuryLabel(inv)}</td>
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
                          {purchaseInvoiceCanReceiveGoods(inv) ? (
                            <Link
                              href={goodsReceiptsHref({
                                po: inv.purchaseOrderId,
                              })}
                              className="am-btn am-btn--secondary am-btn--sm"
                            >
                              {tif(locale, "pi.receive")}
                            </Link>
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
                  <th className="px-2 py-2 text-end">
                    {tif(locale, "bal.balance")}
                  </th>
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

      {createOpen ? (
        <PurchaseInvoiceCreateDialog
          key={`pi-create-${createPoId || "direct"}`}
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={handleCreated}
          suppliers={suppliers}
          items={items}
          warehouses={warehouses}
          initialPoId={createPoId}
          initialMode={createPoId ? "matched" : "direct"}
          externalUpdate={externalUpdate}
          onAcknowledgeExternal={acknowledgeExternal}
          isStaleForSave={isStaleForSave}
        />
      ) : null}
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
