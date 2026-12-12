"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeftRight,
  Ban,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  PackagePlus,
  Pencil,
  Play,
  Plus,
  SlidersHorizontal,
  Warehouse,
} from "lucide-react";

import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ItemCreateWizard } from "@/components/items/item-create-drawer";
import { FinTable, type FinColumn } from "@/components/reports/financial/fin-shared";
import { EmptyState } from "@/components/reports/sales/sales-report-shared";
import { StockOpDialog } from "@/components/stock-adjustments/stock-op-dialog";
import { TransferFormDialog } from "@/components/stock-transfers/transfer-form-dialog";
import { StocktakingCreateDialog } from "@/components/stocktaking/stocktaking-create-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { WarehouseDialogs, type WarehouseDialogState } from "@/components/warehouses/warehouse-dialogs";
import { tc } from "@/i18n/catalog";
import { tirh } from "@/i18n/inventory-reports-hub";
import { tst } from "@/i18n/stocktaking";
import { cn } from "@/lib/cn";
import { formatCount, formatIsoDate } from "@/lib/format";
import type { StockOpMode } from "@/lib/inventory/stock-adjustments-hub";
import type { CountSessionRow } from "@/lib/inventory-reports-hub";
import { createItem, getLastItemPersistError, updateItem } from "@/lib/items-store";
import { itemDetailsHref, stocktakingDetailsHref } from "@/lib/record-routes";
import { cancelStocktakingSession, StocktakingError, startStocktakingSession } from "@/lib/stocktaking-store";
import { stocktakingErrorMessage, stocktakingStatusLabel, stocktakingStatusTone } from "@/lib/stocktaking-ui";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem, ItemFormValues } from "@/types/catalog";
import type { StocktakingSession } from "@/types/stocktaking";
import type { WarehouseRecord } from "@/types/warehouse";

type ItemDialog = { mode: "create" } | { mode: "edit"; item: CatalogItem };
type ConfirmState = { kind: "start" | "cancel"; session: StocktakingSession } | null;

interface InventoryActions {
  newItem: () => void;
  editItem: (item: CatalogItem) => void;
  newWarehouse: () => void;
  editWarehouse: (w: WarehouseRecord) => void;
  newCount: (warehouseId?: string) => void;
  newTransfer: (fromWarehouseId?: string) => void;
  stockOp: (mode: StockOpMode, warehouseId?: string) => void;
  startCount: (s: StocktakingSession) => void;
  cancelCount: (s: StocktakingSession) => void;
}

const ActionsContext = createContext<InventoryActions | null>(null);

/**
 * Add / edit popups the inventory reports reuse from their modules — never a
 * parallel form: item create/edit (`ItemCreateWizard`, Annex 01 §3.1),
 * warehouse create/edit (`WarehouseDialogs`, §5 multi-warehouse), stock
 * transfer (`TransferFormDialog`), receive / issue / adjust / opening
 * (`StockOpDialog`), new stock count (`StocktakingCreateDialog`, §5 periodic /
 * surprise count) and open-count start / cancel (stocktaking store
 * transitions, actor-stamped activity).
 * Saving writes the browser stores, so every report recomputes live.
 */
export function InventoryReportActionsProvider({ children }: { children: ReactNode }) {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [itemDialog, setItemDialog] = useState<ItemDialog | null>(null);
  const [itemKey, setItemKey] = useState(0);
  const [warehouseDialog, setWarehouseDialog] = useState<WarehouseDialogState>(null);
  const [countFor, setCountFor] = useState<{ warehouseId: string } | null>(null);
  const [transferFrom, setTransferFrom] = useState<{ from: string } | null>(null);
  const [stockOp, setStockOp] = useState<{ mode: StockOpMode; warehouseId?: string; key: number } | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [busy, setBusy] = useState(false);

  const api: InventoryActions = {
    newItem: () => {
      setItemKey((k) => k + 1);
      setItemDialog({ mode: "create" });
    },
    editItem: (item) => {
      setItemKey((k) => k + 1);
      setItemDialog({ mode: "edit", item });
    },
    newWarehouse: () => setWarehouseDialog({ type: "create" }),
    editWarehouse: (w) => setWarehouseDialog({ type: "edit", warehouse: w }),
    newCount: (warehouseId) => setCountFor({ warehouseId: warehouseId ?? "" }),
    newTransfer: (from) => setTransferFrom({ from: from ?? "" }),
    stockOp: (mode, warehouseId) => setStockOp((prev) => ({ mode, warehouseId, key: (prev?.key ?? 0) + 1 })),
    startCount: (s) => setConfirm({ kind: "start", session: s }),
    cancelCount: (s) => setConfirm({ kind: "cancel", session: s }),
  };

  async function saveItem(values: ItemFormValues): Promise<CatalogItem> {
    const saved = itemDialog?.mode === "edit" ? updateItem(itemDialog.item.id, values) : createItem(values);
    if (!saved || getLastItemPersistError()) {
      toast.push(tc(locale, "items.form.saveError"), "error");
      throw new Error("persist-failed");
    }
    toast.push(tc(locale, "items.form.saveSuccess"));
    return saved;
  }

  function runConfirm() {
    if (!confirm) return;
    setBusy(true);
    try {
      if (confirm.kind === "start") startStocktakingSession(confirm.session.id);
      else cancelStocktakingSession(confirm.session.id);
      toast.push(tirh(locale, confirm.kind === "start" ? "irh.toast.started" : "irh.toast.cancelled"));
      setConfirm(null);
    } catch (err) {
      const code = err instanceof StocktakingError ? err.code : undefined;
      toast.push(code ? stocktakingErrorMessage(locale, code) : tirh(locale, "irh.toast.error"), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ActionsContext.Provider value={api}>
      {children}
      {itemDialog ? (
        <ItemCreateWizard
          key={itemKey}
          open
          locale={locale}
          dir={dir}
          mode={itemDialog.mode}
          item={itemDialog.mode === "edit" ? itemDialog.item : null}
          onClose={() => setItemDialog(null)}
          onSubmit={saveItem}
          onOpenProfile={(record) => {
            setItemDialog(null);
            router.push(itemDetailsHref(record.itemCode));
          }}
        />
      ) : null}
      <WarehouseDialogs state={warehouseDialog} onChange={setWarehouseDialog} openCreatedRecord={false} />
      <StocktakingCreateDialog open={countFor !== null} initialWarehouseId={countFor?.warehouseId ?? ""} onClose={() => setCountFor(null)} />
      <TransferFormDialog
        open={transferFrom !== null}
        initialFromId={transferFrom?.from || undefined}
        onClose={() => setTransferFrom(null)}
        onPosted={() => {
          setTransferFrom(null);
          toast.push(tirh(locale, "irh.toast.transferPosted"));
        }}
      />
      {stockOp ? <StockOpDialog key={stockOp.key} initialMode={stockOp.mode} initialWarehouseId={stockOp.warehouseId} onClose={() => setStockOp(null)} /> : null}
      <ModalDialog
        open={confirm !== null}
        onClose={() => !busy && setConfirm(null)}
        size="md"
        title={tirh(locale, confirm?.kind === "cancel" ? "irh.confirm.cancel.title" : "irh.confirm.start.title")}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={() => setConfirm(null)} disabled={busy}>
              {tirh(locale, "irh.confirm.keep")}
            </button>
            <button
              type="button"
              className={cn("am-btn am-btn--sm am-focus-ring", confirm?.kind === "cancel" ? "am-btn--danger" : "am-btn--primary")}
              onClick={runConfirm}
              disabled={busy}
            >
              {confirm?.kind === "cancel" ? <Ban className="size-3.5" aria-hidden /> : <Play className="size-3.5 rtl:-scale-x-100" aria-hidden />}
              {tirh(locale, "irh.confirm.yes")}
            </button>
          </div>
        }
      >
        {confirm ? (
          <div className="flex flex-col gap-2 text-[12.5px] text-[var(--am-text-secondary)]">
            <p className="font-mono text-[13px] font-bold text-[var(--am-text-primary)]" dir="ltr">
              {confirm.session.number}
            </p>
            <p>{tirh(locale, confirm.kind === "cancel" ? "irh.confirm.cancel.body" : "irh.confirm.start.body")}</p>
          </div>
        ) : null}
      </ModalDialog>
    </ActionsContext.Provider>
  );
}

export function useInventoryActions(): InventoryActions {
  const ctx = useContext(ActionsContext);
  if (!ctx) throw new Error("useInventoryActions must be used inside InventoryReportActionsProvider");
  return ctx;
}

/* ─────────────────────────── Banner controls ─────────────────────────── */

interface MenuEntry {
  id: string;
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  divider?: boolean;
}

const MENU_WIDTH = 236;

const ITEM_CLASS =
  "am-focus-ring flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-start text-[12.5px] font-semibold text-[var(--am-text-primary)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))]";
const ICON_WELL =
  "inline-flex size-7 shrink-0 items-center justify-center rounded-[7px] bg-[color-mix(in_srgb,var(--am-blue-700)_11%,var(--am-surface-raised))] text-[var(--am-blue-700)]";

/** White "New" banner button — every entry opens the module's own popup. */
export function NewInventoryMenu({ warehouseId, hideWarehouse = false }: { warehouseId?: string; hideWarehouse?: boolean }) {
  const { locale } = useLocale();
  const actions = useInventoryActions();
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
    { id: "item", label: tirh(locale, "irh.new.item"), icon: <PackagePlus className="size-4" />, onSelect: actions.newItem },
    ...(hideWarehouse ? [] : [{ id: "warehouse", label: tirh(locale, "irh.new.warehouse"), icon: <Warehouse className="size-4" />, onSelect: actions.newWarehouse }]),
    { id: "receive", label: tirh(locale, "irh.new.receive"), icon: <ClipboardList className="size-4" />, onSelect: () => actions.stockOp("receive", warehouseId), divider: true },
    { id: "transfer", label: tirh(locale, "irh.new.transfer"), icon: <ArrowLeftRight className="size-4 rtl:-scale-x-100" />, onSelect: () => actions.newTransfer(warehouseId) },
    { id: "adjust", label: tirh(locale, "irh.new.adjustment"), icon: <SlidersHorizontal className="size-4" />, onSelect: () => actions.stockOp("adjust", warehouseId) },
    { id: "count", label: tirh(locale, "irh.new.count"), icon: <ClipboardCheck className="size-4" />, onSelect: () => actions.newCount(warehouseId) },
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
        <span className="hidden sm:inline">{tirh(locale, "irh.new")}</span>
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
                  className={cn(ITEM_CLASS, it.divider && "mt-1 border-t border-[var(--am-border-default)] pt-2")}
                >
                  <span className={ICON_WELL}>{it.icon}</span>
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

/** Translucent banner button that opens an edit popup. */
export function BannerEditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={onClick} aria-label={label} title={label}>
      <Pencil className="size-3.5" aria-hidden />
      <span className="hidden md:inline">{label}</span>
    </button>
  );
}

export function EditItemButton({ item }: { item: CatalogItem }) {
  const { locale } = useLocale();
  const actions = useInventoryActions();
  return <BannerEditButton label={tirh(locale, "irh.edit.item")} onClick={() => actions.editItem(item)} />;
}

export function EditWarehouseButton({ warehouse }: { warehouse: WarehouseRecord }) {
  const { locale } = useLocale();
  const actions = useInventoryActions();
  return <BannerEditButton label={tirh(locale, "irh.edit.warehouse")} onClick={() => actions.editWarehouse(warehouse)} />;
}

/* ─────────────────────────── Count sessions table ─────────────────────────── */

const ROW_BTN =
  "am-focus-ring relative z-[2] inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] am-transition-colors";

const CANCELLABLE = new Set(["draft", "in_progress", "counting_completed", "submitted", "approved"]);

/**
 * Stock counts in scope. With `actions`, open counts can be started / cancelled
 * here; counting, review, approval and posting stay on the session page.
 */
export function CountSessionsTable({ rows, actions = false, showWarehouse = true }: { rows: readonly CountSessionRow[]; actions?: boolean; showWarehouse?: boolean }) {
  const { locale } = useLocale();
  const api = useInventoryActions();
  const warehouses = useWarehouses();
  const whName = (id: string) => {
    const w = warehouses.find((x) => x.id === id);
    return w ? (locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr) : id;
  };
  const columns: FinColumn<CountSessionRow>[] = [
    {
      id: "number",
      header: tirh(locale, "irh.col.session"),
      mobile: "title",
      render: (r) => (
        <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
          {r.session.number}
        </span>
      ),
    },
    { id: "date", header: tirh(locale, "irh.col.created"), mobile: "subtitle", render: (r) => formatIsoDate(r.session.createdAt.slice(0, 10), locale) },
    ...(showWarehouse ? [{ id: "wh", header: tirh(locale, "irh.col.warehouse"), render: (r: CountSessionRow) => whName(r.session.warehouseId) }] : []),
    { id: "kind", header: tirh(locale, "irh.col.kind"), render: (r) => tst(locale, `stk.kind.${r.session.kind}`) },
    {
      id: "status",
      header: tirh(locale, "irh.col.status"),
      mobile: "value",
      render: (r) => <StatusBadge label={stocktakingStatusLabel(locale, r.session.status)} tone={stocktakingStatusTone(r.session.status)} />,
    },
    {
      id: "progress",
      header: tirh(locale, "irh.col.progress"),
      align: "end",
      render: (r) => (
        <span className="tabular-nums" dir="ltr">
          {formatCount(r.counted, locale)} / {formatCount(r.lines, locale)}
        </span>
      ),
    },
    {
      id: "var",
      header: tirh(locale, "irh.col.variances"),
      align: "end",
      render: (r) => {
        const n = r.shortageLines + r.surplusLines;
        return <span className={cn("tabular-nums", n > 0 && "font-bold text-[var(--am-warning-600)]")}>{formatCount(n, locale)}</span>;
      },
    },
    ...(actions
      ? [
          {
            id: "actions",
            header: tirh(locale, "irh.col.actions"),
            align: "end" as const,
            render: (r: CountSessionRow) => (
              <span className="inline-flex items-center justify-end gap-0.5" data-row-ignore="">
                {r.session.status === "draft" ? (
                  <button
                    type="button"
                    className={cn(ROW_BTN, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]")}
                    title={tirh(locale, "irh.act.start")}
                    aria-label={`${tirh(locale, "irh.act.start")} ${r.session.number}`}
                    onClick={() => api.startCount(r.session)}
                  >
                    <Play className="size-4 rtl:-scale-x-100" aria-hidden />
                  </button>
                ) : null}
                <Link
                  href={stocktakingDetailsHref(r.session.id)}
                  className={cn(ROW_BTN, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]")}
                  title={tirh(locale, "irh.act.open")}
                  aria-label={`${tirh(locale, "irh.act.open")} ${r.session.number}`}
                >
                  <Pencil className="size-4" aria-hidden />
                </Link>
                {CANCELLABLE.has(r.session.status) ? (
                  <button
                    type="button"
                    className={cn(ROW_BTN, "hover:bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] hover:text-[var(--am-danger-600)]")}
                    title={tirh(locale, "irh.act.cancel")}
                    aria-label={`${tirh(locale, "irh.act.cancel")} ${r.session.number}`}
                    onClick={() => api.cancelCount(r.session)}
                  >
                    <Ban className="size-4" aria-hidden />
                  </button>
                ) : null}
              </span>
            ),
          },
        ]
      : []),
  ];
  return (
    <>
      {actions ? (
        <p className="border-b border-[var(--am-border-default)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]">{tirh(locale, "irh.open.note")}</p>
      ) : null}
      <FinTable<CountSessionRow>
        rows={rows}
        columns={columns}
        rowKey={(r) => r.session.id}
        rowHref={(r) => stocktakingDetailsHref(r.session.id)}
        rowLabel={(r) => r.session.number}
        empty={<EmptyState icon={ClipboardCheck} message={tirh(locale, actions ? "irh.open.empty" : "irh.empty")} />}
        minWidth={showWarehouse ? 820 : 700}
      />
    </>
  );
}
