"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Ban, ChevronDown, FilePenLine, FilePlus2, HandCoins, Pencil, Plus, Send, UserPlus } from "lucide-react";

import { CustomerFormDialog } from "@/components/customers/customer-form-dialog";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { ItemCreateWizard } from "@/components/items/item-create-drawer";
import { useFinDialog } from "@/components/reports/financial/fin-dialogs";
import { FinTable, type FinColumn } from "@/components/reports/financial/fin-shared";
import { useSalesInvoiceActions } from "@/components/sales/sales-invoice-actions";
import { SalesInvoiceFormDialog } from "@/components/sales/sales-invoice-form-dialog";
import { useToast } from "@/components/ui/toast";
import { tc } from "@/i18n/catalog";
import { tsrh } from "@/i18n/sales-reports-hub";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { getLastItemPersistError, updateItem } from "@/lib/items-store";
import { salesInvoiceDetailsHref } from "@/lib/record-routes";
import { salesCustomerName } from "@/lib/sales-invoices-hub";
import { salesInvoiceApprovalGate, salesInvoiceTotal } from "@/lib/sales-invoices-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem, ItemFormValues } from "@/types/catalog";
import type { SalesInvoiceFormValues, SalesInvoiceRecord } from "@/types/sales";

import { EmptyState, paymentLabel } from "./sales-report-shared";

type InvoiceInitial = Partial<Pick<SalesInvoiceFormValues, "customerId" | "warehouseId" | "invoiceDate">>;

type DialogState =
  | { kind: "invoice"; editing: SalesInvoiceRecord | null; initial?: InvoiceInitial }
  | { kind: "customer"; customerId?: string }
  | { kind: "item"; item: CatalogItem };

interface ReportActions {
  newInvoice: (initial?: InvoiceInitial) => void;
  editInvoice: (inv: SalesInvoiceRecord) => void;
  postInvoice: (inv: SalesInvoiceRecord) => void;
  cancelInvoice: (inv: SalesInvoiceRecord) => void;
  newCustomer: () => void;
  editCustomer: (id: string) => void;
  editItem: (item: CatalogItem) => void;
  receipt: (customerId?: string) => void;
}

const ActionsContext = createContext<ReportActions | null>(null);

/**
 * Hosts the add / edit popups the sales reports reuse from their modules:
 * sales invoice create/edit (Annex 01 §9.2 — drafts only; posting goes through
 * the discount approval gate, TA2-APW), customer create/edit, item edit and
 * customer receipt vouchers (TA2-CFM-01 — collection is a separate document).
 * Saving updates the browser stores, so every report recomputes live.
 */
export function SalesReportActionsProvider({ children }: { children: ReactNode }) {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const openFin = useFinDialog();
  const invoiceActions = useSalesInvoiceActions();
  const [dialog, setDialog] = useState<DialogState | null>(null);

  const api: ReportActions = {
    newInvoice: (initial) => setDialog({ kind: "invoice", editing: null, initial }),
    editInvoice: (inv) => setDialog({ kind: "invoice", editing: inv }),
    postInvoice: (inv) => {
      const gate = salesInvoiceApprovalGate(inv);
      if (gate.status === "required" || gate.status === "rejected") invoiceActions.requestApproval(inv);
      else invoiceActions.requestPost(inv);
    },
    cancelInvoice: (inv) => invoiceActions.requestCancel(inv),
    newCustomer: () => setDialog({ kind: "customer" }),
    editCustomer: (id) => setDialog({ kind: "customer", customerId: id }),
    editItem: (item) => setDialog({ kind: "item", item }),
    receipt: (customerId) => openFin({ kind: "voucher", type: "receipt", partyId: customerId }),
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

  return (
    <ActionsContext.Provider value={api}>
      {children}
      <SalesInvoiceFormDialog
        open={dialog?.kind === "invoice"}
        editing={dialog?.kind === "invoice" ? dialog.editing : null}
        initial={dialog?.kind === "invoice" ? dialog.initial : undefined}
        onClose={() => setDialog(null)}
      />
      {dialog?.kind === "customer" ? (
        <CustomerFormDialog customerId={dialog.customerId} onClose={() => setDialog(null)} onSaved={() => setDialog(null)} />
      ) : null}
      {dialog?.kind === "item" ? (
        <ItemCreateWizard open locale={locale} dir={dir} mode="edit" item={dialog.item} onClose={() => setDialog(null)} onSubmit={saveItem} />
      ) : null}
      {invoiceActions.dialog}
    </ActionsContext.Provider>
  );
}

export function useReportActions(): ReportActions {
  const ctx = useContext(ActionsContext);
  if (!ctx) throw new Error("useReportActions must be used inside SalesReportActionsProvider");
  return ctx;
}

/* ─────────────────────────── Banner controls ─────────────────────────── */

interface MenuEntry {
  id: string;
  label: string;
  icon: ReactNode;
  onSelect: () => void;
}

const MENU_WIDTH = 220;

/** White "New" banner button with the report's add popups. */
export function NewOperationsMenu({ invoiceInitial, customerId }: { invoiceInitial?: InvoiceInitial; customerId?: string }) {
  const { locale } = useLocale();
  const actions = useReportActions();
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

  const entries: MenuEntry[] = [
    { id: "invoice", label: tsrh(locale, "srh.new.invoice"), icon: <FilePlus2 className="size-4" />, onSelect: () => actions.newInvoice(invoiceInitial) },
    ...(customerId ? [] : [{ id: "customer", label: tsrh(locale, "srh.new.customer"), icon: <UserPlus className="size-4" />, onSelect: actions.newCustomer }]),
    // Receipts expose cash detail (TA2-CVP-01-05) — hidden for restricted roles (browser mask only).
    ...(mounted && canViewCostClass("cash_detail")
      ? [{ id: "receipt", label: tsrh(locale, "srh.new.receipt"), icon: <HandCoins className="size-4" />, onSelect: () => actions.receipt(customerId) }]
      : []),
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
        <span className="hidden sm:inline">{tsrh(locale, "srh.new")}</span>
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

/** Translucent banner button that opens an edit popup (customer / item). */
export function BannerEditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={onClick} aria-label={label} title={label}>
      <Pencil className="size-3.5" aria-hidden />
      <span className="hidden md:inline">{label}</span>
    </button>
  );
}

export function EditCustomerButton({ customerId }: { customerId: string }) {
  const { locale } = useLocale();
  const actions = useReportActions();
  return <BannerEditButton label={tsrh(locale, "srh.edit.customer")} onClick={() => actions.editCustomer(customerId)} />;
}

export function EditItemButton({ item }: { item: CatalogItem }) {
  const { locale } = useLocale();
  const actions = useReportActions();
  return <BannerEditButton label={tsrh(locale, "srh.edit.item")} onClick={() => actions.editItem(item)} />;
}

/* ─────────────────────────── Drafts table ─────────────────────────── */

const ROW_BTN =
  "am-focus-ring relative z-[2] inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] am-transition-colors";

/**
 * Draft invoices in the report scope. Drafts are not sales; editing opens the
 * invoice popup, posting runs the same gate as the invoices hub.
 */
export function DraftInvoicesTable({ rows, showCustomer = true }: { rows: readonly SalesInvoiceRecord[]; showCustomer?: boolean }) {
  const { locale } = useLocale();
  const actions = useReportActions();
  const columns: FinColumn<SalesInvoiceRecord>[] = [
    {
      id: "number",
      header: tsrh(locale, "srh.col.invoice"),
      mobile: "title",
      render: (r) => (
        <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
          <FilePenLine className="size-3.5 text-[var(--am-warning-600)]" aria-hidden />
          {r.number}
        </span>
      ),
    },
    { id: "date", header: tsrh(locale, "srh.col.date"), mobile: "subtitle", render: (r) => formatIsoDate(r.invoiceDate, locale) },
    ...(showCustomer
      ? [{ id: "customer", header: tsrh(locale, "srh.col.customer"), render: (r: SalesInvoiceRecord) => salesCustomerName(r.customerId, locale) }]
      : []),
    { id: "pay", header: tsrh(locale, "srh.col.payment"), render: (r) => paymentLabel(locale, r.paymentMethod) },
    {
      id: "total",
      header: tsrh(locale, "srh.col.total"),
      align: "end",
      mobile: "value",
      render: (r) => (
        <span dir="ltr" className="font-bold text-[var(--am-text-primary)]">
          {formatMoney(salesInvoiceTotal(r), r.currency, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: tsrh(locale, "srh.col.actions"),
      align: "end",
      render: (r) => (
        <span className="inline-flex items-center justify-end gap-0.5" data-row-ignore="">
          <button
            type="button"
            className={cn(ROW_BTN, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]")}
            title={tsrh(locale, "srh.act.edit")}
            aria-label={`${tsrh(locale, "srh.act.edit")} ${r.number}`}
            onClick={() => actions.editInvoice(r)}
          >
            <Pencil className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            className={cn(ROW_BTN, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]")}
            title={tsrh(locale, "srh.act.post")}
            aria-label={`${tsrh(locale, "srh.act.post")} ${r.number}`}
            onClick={() => actions.postInvoice(r)}
          >
            <Send className="size-4 rtl:-scale-x-100" aria-hidden />
          </button>
          <button
            type="button"
            className={cn(ROW_BTN, "hover:bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] hover:text-[var(--am-danger-600)]")}
            title={tsrh(locale, "srh.act.cancel")}
            aria-label={`${tsrh(locale, "srh.act.cancel")} ${r.number}`}
            onClick={() => actions.cancelInvoice(r)}
          >
            <Ban className="size-4" aria-hidden />
          </button>
        </span>
      ),
    },
  ];
  return (
    <>
      <p className="border-b border-[var(--am-border-default)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]">{tsrh(locale, "srh.drafts.note")}</p>
      <FinTable<SalesInvoiceRecord>
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        rowHref={(r) => salesInvoiceDetailsHref(r.id)}
        rowLabel={(r) => r.number}
        empty={<EmptyState icon={FilePenLine} message={tsrh(locale, "srh.drafts.empty")} />}
        minWidth={720}
      />
    </>
  );
}
