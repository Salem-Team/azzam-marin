"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Ban, ChevronDown, Container, FilePenLine, FilePlus2, HandCoins, Pencil, Plus, Send, ShieldCheck, UserPlus } from "lucide-react";

import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ItemCreateWizard } from "@/components/items/item-create-drawer";
import { PurchaseInvoiceCreateDialog } from "@/components/purchasing/purchase-invoice-create-dialog";
import { useFinDialog } from "@/components/reports/financial/fin-dialogs";
import { FinTable, type FinColumn } from "@/components/reports/financial/fin-shared";
import { EmptyState } from "@/components/reports/sales/sales-report-shared";
import { SupplierDialogs } from "@/components/suppliers/supplier-dialogs";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { useStaleFormGuard } from "@/hooks/use-stale-form-guard";
import { tc } from "@/i18n/catalog";
import { purchaseInvoiceErrorMessage } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { tpi } from "@/i18n/purchase-invoices-hub";
import { tprh, type PurchasingReportsHubKey } from "@/i18n/purchasing-reports-hub";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { getLastItemPersistError, updateItem, useItems } from "@/lib/items-store";
import { purchaseInvoiceApproval, submitPurchaseInvoiceForApproval } from "@/lib/purchase-invoices-hub";
import {
  PURCHASE_INVOICES_STORAGE_KEY,
  PurchaseInvoiceError,
  getPurchaseInvoiceById,
  postPurchaseInvoice,
  purchaseInvoiceTotal,
  voidPurchaseInvoice,
} from "@/lib/purchase-invoices-store";
import { importShipmentsHref, purchaseInvoiceDetailsHref } from "@/lib/record-routes";
import { createSubmitLock } from "@/lib/submit-lock";
import { getSupplierById, useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem, ItemFormValues } from "@/types/catalog";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";

type DialogState =
  | { kind: "invoice"; editing: PurchaseInvoiceRecord | null; seq: number }
  | { kind: "supplier"; supplierId?: string }
  | { kind: "item"; item: CatalogItem }
  | { kind: "approval"; invoiceId: string }
  | { kind: "void"; invoiceId: string };

interface ReportActions {
  newInvoice: () => void;
  editInvoice: (inv: PurchaseInvoiceRecord) => void;
  postInvoice: (inv: PurchaseInvoiceRecord) => void;
  voidInvoice: (inv: PurchaseInvoiceRecord) => void;
  newSupplier: () => void;
  editSupplier: (id: string) => void;
  editItem: (item: CatalogItem) => void;
  payment: (supplierId?: string) => void;
  newShipment: () => void;
}

const ActionsContext = createContext<ReportActions | null>(null);

/**
 * Hosts the add / edit popups the purchasing reports reuse from their modules:
 * purchase invoice create / draft edit (Annex 01 §6, CR-PI-02 — direct invoice
 * is the employee path; drafts only), posting through the TA2-APW threshold
 * gate (approval request when required), void with confirmation, supplier
 * create / edit (TA-07), item edit, and supplier payment vouchers (TA2-CFM-02 —
 * payment is a separate document). Saves write the browser stores, so every
 * report recomputes live. Import shipments are created on their own module page.
 */
export function PurchasingReportActionsProvider({ children }: { children: ReactNode }) {
  "use no memo";
  const { locale, dir } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const openFin = useFinDialog();
  const suppliers = useSuppliers();
  const items = useItems();
  const warehouses = useWarehouses();
  const lock = useRef(createSubmitLock());
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [reason, setReason] = useState("");
  const invoiceOpen = dialog?.kind === "invoice";
  const { externalUpdate, acknowledgeExternal, isStaleForSave } = useStaleFormGuard(PURCHASE_INVOICES_STORAGE_KEY, invoiceOpen);

  function errorText(e: unknown): string {
    if (e instanceof PurchaseInvoiceError) {
      return e.code === "has-payments" ? tpi(locale, "pih.err.hasPayments") : purchaseInvoiceErrorMessage(locale, e.code) || to(locale, "ops.saveError");
    }
    return to(locale, "ops.saveError");
  }

  const api: ReportActions = {
    newInvoice: () => setDialog({ kind: "invoice", editing: null, seq: Date.now() }),
    editInvoice: (inv) => setDialog({ kind: "invoice", editing: inv, seq: Date.now() }),
    postInvoice: (inv) => {
      const current = getPurchaseInvoiceById(inv.id) ?? inv;
      const gate = purchaseInvoiceApproval(current).state;
      if (gate === "required" || gate === "rejected") {
        setReason("");
        setDialog({ kind: "approval", invoiceId: current.id });
        return;
      }
      if (gate === "pending") {
        toast.push(tprh(locale, "prh.approval.pending"), "info");
        return;
      }
      if (!lock.current.tryAcquire()) return;
      try {
        postPurchaseInvoice(current.id);
        toast.push(tpi(locale, "pih.posted"), "success");
      } catch (e) {
        toast.push(errorText(e), "error", { persistent: true });
      } finally {
        lock.current.release();
      }
    },
    voidInvoice: (inv) => setDialog({ kind: "void", invoiceId: inv.id }),
    newSupplier: () => setDialog({ kind: "supplier" }),
    editSupplier: (id) => setDialog({ kind: "supplier", supplierId: id }),
    editItem: (item) => setDialog({ kind: "item", item }),
    payment: (supplierId) => openFin({ kind: "voucher", type: "payment", partyId: supplierId }),
    newShipment: () => router.push(importShipmentsHref()),
  };

  async function saveItem(values: ItemFormValues): Promise<CatalogItem> {
    if (dialog?.kind !== "item") throw new Error("missing");
    const updated = updateItem(dialog.item.id, values);
    if (!updated || getLastItemPersistError()) {
      toast.push(tc(locale, "items.form.saveError"), "error");
      throw new Error("persist-failed");
    }
    toast.push(tc(locale, "items.form.saveSuccess"));
    return updated;
  }

  const target = dialog?.kind === "approval" || dialog?.kind === "void" ? getPurchaseInvoiceById(dialog.invoiceId) : undefined;

  function confirmVoid() {
    if (!target || !lock.current.tryAcquire()) return;
    try {
      voidPurchaseInvoice(target.id);
      toast.push(tpi(locale, "pih.d.void.done"), "success");
      setDialog(null);
    } catch (e) {
      toast.push(errorText(e), "error", { persistent: true });
    } finally {
      lock.current.release();
    }
  }

  function submitApproval() {
    if (!target || !reason.trim() || !lock.current.tryAcquire()) return;
    try {
      submitPurchaseInvoiceForApproval(target, reason.trim());
      toast.push(tpi(locale, "pih.d.approval.sent"), "success");
      setDialog(null);
    } catch {
      toast.push(to(locale, "ops.saveError"), "error");
    } finally {
      lock.current.release();
    }
  }

  return (
    <ActionsContext.Provider value={api}>
      {children}
      {dialog?.kind === "invoice" ? (
        <PurchaseInvoiceCreateDialog
          key={`prh-pi-${dialog.editing?.id ?? "new"}-${dialog.seq}`}
          open
          editInvoice={dialog.editing}
          onClose={() => setDialog(null)}
          onCreated={() => toast.push(to(locale, "ops.saveSuccess"), "success")}
          onUpdated={(updated) => toast.push(tpi(locale, "pih.f.updated", { number: updated.number }), "success")}
          suppliers={suppliers}
          items={items}
          warehouses={warehouses}
          initialMode="direct"
          externalUpdate={externalUpdate}
          onAcknowledgeExternal={acknowledgeExternal}
          isStaleForSave={isStaleForSave}
        />
      ) : null}
      <SupplierDialogs
        kind={dialog?.kind === "supplier" ? (dialog.supplierId ? "edit" : "create") : null}
        supplierId={dialog?.kind === "supplier" ? dialog.supplierId : undefined}
        onClose={() => setDialog(null)}
      />
      {dialog?.kind === "item" ? (
        <ItemCreateWizard open locale={locale} dir={dir} mode="edit" item={dialog.item} onClose={() => setDialog(null)} onSubmit={saveItem} />
      ) : null}
      <ModalDialog
        open={dialog?.kind === "void" && target != null}
        onClose={() => setDialog(null)}
        title={tpi(locale, "pih.d.void.title")}
        footer={
          <>
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setDialog(null)}>
              {tpi(locale, "pih.cancel")}
            </button>
            <button
              type="button"
              className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)]"
              onClick={confirmVoid}
            >
              <Ban className="size-3.5" aria-hidden />
              {tpi(locale, "pih.d.void.confirm")}
            </button>
          </>
        }
      >
        <p className="text-[13px] text-[var(--am-text-primary)]">{target ? tpi(locale, "pih.d.void.body", { number: target.number }) : null}</p>
      </ModalDialog>
      <ModalDialog
        open={dialog?.kind === "approval" && target != null}
        onClose={() => setDialog(null)}
        title={tpi(locale, "pih.d.submitApproval")}
        footer={
          <>
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setDialog(null)}>
              {tpi(locale, "pih.cancel")}
            </button>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={submitApproval} disabled={!reason.trim()}>
              <Send className="size-3.5" aria-hidden />
              {tpi(locale, "pih.d.approval.submit")}
            </button>
          </>
        }
      >
        {target ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2.5 text-[12.5px]">
              <span className="font-mono font-bold" dir="ltr">
                {target.number}
              </span>
              <span className="font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                {formatMoney(purchaseInvoiceTotal(target), target.currency, locale)}
              </span>
            </div>
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-[var(--am-text-secondary)]">
              {tpi(locale, "pih.d.approval.reason")}
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder={tpi(locale, "pih.d.approval.reasonPh")}
                className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 py-2 text-[13px] font-normal text-[var(--am-text-primary)]"
              />
            </label>
          </div>
        ) : null}
      </ModalDialog>
    </ActionsContext.Provider>
  );
}

export function usePurchasingActions(): ReportActions {
  const ctx = useContext(ActionsContext);
  if (!ctx) throw new Error("usePurchasingActions must be used inside PurchasingReportActionsProvider");
  return ctx;
}

/* ─────────────────────────── Banner controls ─────────────────────────── */

const MENU_WIDTH = 230;

/** White "New" banner button with the report's add popups. */
export function NewPurchasingMenu({ supplierId, hideSupplier = false }: { supplierId?: string; hideSupplier?: boolean }) {
  const { locale } = useLocale();
  const actions = usePurchasingActions();
  const mounted = useClientMounted();
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const open = coords !== null;

  useEffect(() => {
    if (!open) return;
    const close = () => setCoords(null);
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !triggerRef.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const entries: { id: string; label: string; icon: ReactNode; onSelect: () => void }[] = [
    { id: "invoice", label: tprh(locale, "prh.new.invoice"), icon: <FilePlus2 className="size-4" />, onSelect: actions.newInvoice },
    ...(hideSupplier ? [] : [{ id: "supplier", label: tprh(locale, "prh.new.supplier"), icon: <UserPlus className="size-4" />, onSelect: actions.newSupplier }]),
    // Payment vouchers expose treasury detail (TA2-CVP-01-05) — hidden for restricted roles (browser mask only).
    ...(mounted && canViewCostClass("cash_detail")
      ? [{ id: "payment", label: tprh(locale, "prh.new.payment"), icon: <HandCoins className="size-4" />, onSelect: () => actions.payment(supplierId) }]
      : []),
    { id: "shipment", label: tprh(locale, "prh.new.shipment"), icon: <Container className="size-4" />, onSelect: actions.newShipment },
  ];

  function toggle() {
    if (open || !triggerRef.current) {
      setCoords(null);
      return;
    }
    // Portaled + fixed: the navy banner clips overflow.
    const r = triggerRef.current.getBoundingClientRect();
    const rtl = document.documentElement.dir === "rtl";
    const left = Math.min(Math.max(rtl ? r.left : r.right - MENU_WIDTH, 8), window.innerWidth - MENU_WIDTH - 8);
    setCoords({ top: r.bottom + 6, left });
  }

  return (
    <>
      <button ref={triggerRef} type="button" className={BANNER_BUTTON_CLASS} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
        <Plus className="size-4" aria-hidden />
        <span className="hidden sm:inline">{tprh(locale, "prh.new")}</span>
        <ChevronDown className={cn("size-3.5 am-transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {coords
        ? createPortal(
            <div
              ref={panelRef}
              role="menu"
              style={{ top: coords.top, left: coords.left, width: MENU_WIDTH }}
              className="am-surface-panel fixed z-[80] overflow-hidden rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-lg)]"
            >
              {entries.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setCoords(null);
                    it.onSelect();
                  }}
                  className="am-focus-ring flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-start text-[12.5px] font-semibold text-[var(--am-text-primary)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))]"
                >
                  <span className="inline-flex size-7 items-center justify-center rounded-[7px] bg-[color-mix(in_srgb,var(--am-blue-700)_11%,var(--am-surface-raised))] text-[var(--am-blue-700)]">
                    {it.icon}
                  </span>
                  {it.label}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function BannerEditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={onClick} aria-label={label} title={label}>
      <Pencil className="size-3.5" aria-hidden />
      <span className="hidden md:inline">{label}</span>
    </button>
  );
}

export function EditSupplierButton({ supplierId }: { supplierId: string }) {
  const { locale } = useLocale();
  const actions = usePurchasingActions();
  return <BannerEditButton label={tprh(locale, "prh.edit.supplier")} onClick={() => actions.editSupplier(supplierId)} />;
}

export function EditItemButton({ item }: { item: CatalogItem }) {
  const { locale } = useLocale();
  const actions = usePurchasingActions();
  return <BannerEditButton label={tprh(locale, "prh.edit.item")} onClick={() => actions.editItem(item)} />;
}

/* ─────────────────────────── Drafts table ─────────────────────────── */

const ROW_BTN =
  "am-focus-ring relative z-[2] inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] am-transition-colors";

/**
 * Draft purchase invoices in scope. Drafts are not purchases; editing opens the
 * module popup, posting runs the same TA2-APW gate as the invoices hub.
 */
export function DraftPurchaseInvoicesTable({
  rows,
  showSupplier = true,
  showValues,
}: {
  rows: readonly PurchaseInvoiceRecord[];
  showSupplier?: boolean;
  showValues: boolean;
}) {
  "use no memo";
  const { locale } = useLocale();
  const actions = usePurchasingActions();
  const columns: FinColumn<PurchaseInvoiceRecord>[] = [
    {
      id: "number",
      header: tprh(locale, "prh.col.invoice"),
      mobile: "title",
      render: (r) => (
        <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
          <FilePenLine className="size-3.5 text-[var(--am-warning-600)]" aria-hidden />
          {r.number}
        </span>
      ),
    },
    { id: "date", header: tprh(locale, "prh.col.date"), mobile: "subtitle", render: (r) => formatIsoDate(r.invoiceDate, locale) },
    ...(showSupplier
      ? [
          {
            id: "supplier",
            header: tprh(locale, "prh.col.supplier"),
            render: (r: PurchaseInvoiceRecord) => {
              const s = getSupplierById(r.supplierId);
              return s ? (locale === "ar" ? s.nameAr || s.nameEn : s.nameEn || s.nameAr) : r.supplierId;
            },
          },
        ]
      : []),
    { id: "pay", header: tprh(locale, "prh.col.payment"), render: (r) => tprh(locale, `prh.pay.${r.paymentMethod ?? "credit"}` as PurchasingReportsHubKey) },
    {
      id: "approval",
      header: tprh(locale, "prh.col.status"),
      render: (r) => {
        const s = purchaseInvoiceApproval(r).state;
        if (s === "required" || s === "rejected") return <StatusBadge label={tprh(locale, "prh.approval.required")} tone="low" />;
        if (s === "pending") return <StatusBadge label={tprh(locale, "prh.approval.pending")} tone="inTransit" />;
        return <StatusBadge label={tprh(locale, "prh.drafts")} tone="pending" />;
      },
    },
    {
      id: "total",
      header: tprh(locale, "prh.col.total"),
      align: "end",
      mobile: "value",
      render: (r) => (
        <span dir="ltr" className="font-bold text-[var(--am-text-primary)]">
          {showValues ? formatMoney(purchaseInvoiceTotal(r), r.currency, locale) : tprh(locale, "prh.masked")}
        </span>
      ),
    },
    {
      id: "actions",
      header: tprh(locale, "prh.col.actions"),
      align: "end",
      render: (r) => {
        const gate = purchaseInvoiceApproval(r).state;
        const needsApproval = gate === "required" || gate === "rejected";
        const postLabel = tprh(locale, needsApproval ? "prh.act.approval" : "prh.act.post");
        return (
          <span className="inline-flex items-center justify-end gap-0.5" data-row-ignore="">
            <button
              type="button"
              className={cn(ROW_BTN, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]")}
              title={tprh(locale, "prh.act.edit")}
              aria-label={`${tprh(locale, "prh.act.edit")} ${r.number}`}
              onClick={() => actions.editInvoice(r)}
            >
              <Pencil className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              className={cn(ROW_BTN, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)] disabled:opacity-40")}
              title={postLabel}
              aria-label={`${postLabel} ${r.number}`}
              disabled={gate === "pending"}
              onClick={() => actions.postInvoice(r)}
            >
              {needsApproval ? <ShieldCheck className="size-4" aria-hidden /> : <Send className="size-4 rtl:-scale-x-100" aria-hidden />}
            </button>
            <button
              type="button"
              className={cn(ROW_BTN, "hover:bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] hover:text-[var(--am-danger-600)]")}
              title={tprh(locale, "prh.act.void")}
              aria-label={`${tprh(locale, "prh.act.void")} ${r.number}`}
              onClick={() => actions.voidInvoice(r)}
            >
              <Ban className="size-4" aria-hidden />
            </button>
          </span>
        );
      },
    },
  ];
  return (
    <>
      <p className="border-b border-[var(--am-border-default)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]">{tprh(locale, "prh.drafts.note")}</p>
      <FinTable<PurchaseInvoiceRecord>
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        rowHref={(r) => purchaseInvoiceDetailsHref(r.id)}
        rowLabel={(r) => r.number}
        empty={<EmptyState icon={FilePenLine} message={tprh(locale, "prh.drafts.empty")} />}
        minWidth={820}
      />
    </>
  );
}
