"use client";

import { useEffect, useRef, useState } from "react";
import { Boxes, ChevronLeft, ChevronRight, ClipboardList, Coins, Download, Package, PencilLine, SearchCheck, Upload, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import {
  CurrencySwitch,
  csvCell,
  downloadCsv,
  FinanceBanner,
  FinanceHome,
  FinanceKpiRow,
  HUB_INPUT,
  HUB_NUM,
  HUB_TD,
  HUB_TFOOT_ROW,
  HUB_TH,
  HUB_THEAD,
  HubEmpty,
  HubNotice,
  Segmented,
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import { StockCostDialog } from "@/components/stock-search/stock-cost-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tc, type CatalogKey } from "@/i18n/catalog";
import { tls } from "@/i18n/low-stock-hub";
import { tssr } from "@/i18n/stock-search";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { formatCount, formatMoneyExact } from "@/lib/format";
import { useScanHandler } from "@/lib/hardware/scan-bus";
import { useWarehouseStock } from "@/lib/inventory-stock-store";
import { useItems } from "@/lib/items-store";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { itemDetailsHref } from "@/lib/record-routes";
import {
  buildStockSearch,
  warehouseNames,
  type StockCostSource,
  type StockSearchCurrency,
  type StockSearchRow,
} from "@/lib/stock-search";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { ItemCategoryId, StockCostKind } from "@/types/catalog";
import { numberFormat } from "@/lib/intl-cache";

const CATEGORIES: readonly ItemCategoryId[] = [
  "oils_supplies",
  "electrical",
  "rigging",
  "cooling_fluids",
  "coatings",
  "hardware",
  "hoses",
  "sealing",
  "engine_units",
  "other",
  "uncategorized",
];

// Rendering every item at once froze slow PCs with the full catalog (3k+ rows).
const PAGE_SIZE = 100;

const num = (v: number) =>
  numberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
const qtyFmt = (v: number) =>
  numberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 3 }).format(v);

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

function modalIsOpen(): boolean {
  // Ignore closed drawers (kept in the DOM under aria-hidden).
  return [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].some(
    (el) => !el.closest('[aria-hidden="true"]') && el.getClientRects().length > 0,
  );
}

function Inner() {
  // Render reads module stores via selectors — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const mounted = useClientMounted();
  const items = useItems();
  const warehouses = useWarehouses();
  const invoices = usePurchaseInvoices();
  const balances = useWarehouseStock();
  const canSeeCost = mounted ? canViewCostClass("item_cost") : false;

  const [currency, setCurrency] = useState<StockSearchCurrency>("EGP");
  const [field, setField] = useState<"name" | "code">("name");
  const [query, setQuery] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [category, setCategory] = useState<ItemCategoryId | "">("");
  const [showZero, setShowZero] = useState(true);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ row: StockSearchRow; kind: StockCostKind } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const result = mounted
    ? buildStockSearch({
        items,
        balances,
        invoices,
        currency,
        filters: {
          query,
          queryField: field,
          warehouseId: warehouseId || null,
          category: category || null,
          hideZero: !showZero,
          includeInactive,
        },
      })
    : { rows: [], totals: { qty: 0, saleValue: 0, purchaseValue: 0, unpricedRows: 0 } };
  const { rows, totals } = result;
  const selectedIndex = rows.findIndex((r) => r.key === selectedKey);
  const selected = selectedIndex >= 0 ? rows[selectedIndex]! : null;
  const withStock = rows.filter((r) => r.qty !== 0).length;
  // Any filter change starts again at page 1.
  const filterSig = [currency, field, query, warehouseId, category, showZero, includeInactive].join("|");
  const [paging, setPaging] = useState({ sig: filterSig, page: 0 });
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = paging.sig === filterSig ? Math.min(paging.page, pages - 1) : 0;
  const setPage = (p: number) => setPaging({ sig: filterSig, page: p });
  const pageRows = rows.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  const latest = useRef({ rows, selectedIndex, selected, canSeeCost, setPage });
  useEffect(() => {
    latest.current = { rows, selectedIndex, selected, canSeeCost, setPage };
  });

  function openEdit(kind: StockCostKind, row: StockSearchRow | null) {
    if (!latest.current.canSeeCost) {
      toast.push(tssr(locale, "ssr.noCostRight"), "error");
      return;
    }
    if (!row) {
      toast.push(tssr(locale, "ssr.selectFirst"), "info");
      return;
    }
    setEditing({ row, kind });
  }

  // Legacy keys: F1 / F2 edit the selected row, arrows move, Enter opens the item.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (modalIsOpen()) return;
      const { rows: list, selectedIndex: idx, selected: sel, setPage: goTo } = latest.current;
      if (e.key === "F1" || e.key === "F2") {
        e.preventDefault();
        openEdit(e.key === "F1" ? "avg" : "last", sel);
        return;
      }
      if (isTypingTarget(e.target)) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (list.length === 0) return;
        e.preventDefault();
        const next = idx < 0 ? 0 : Math.min(list.length - 1, Math.max(0, idx + (e.key === "ArrowDown" ? 1 : -1)));
        setSelectedKey(list[next]!.key);
        goTo(Math.floor(next / PAGE_SIZE));
        // The row may be on a page that renders on the next frame.
        requestAnimationFrame(() =>
          document.getElementById(`ssr-row-${list[next]!.key}`)?.scrollIntoView({ block: "nearest" }),
        );
      } else if (e.key === "Enter" && sel) {
        e.preventDefault();
        router.push(itemDetailsHref(sel.itemCode));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, locale]);

  // A hardware scan fills the search box (code search).
  useScanHandler((code) => {
    setField("code");
    setQuery(code);
    searchRef.current?.focus();
    return true;
  });

  const groupLabel = (c: ItemCategoryId) => tc(locale, `items.category.${c}` as CatalogKey);
  const whLabel = (r: StockSearchRow) => warehouseNames(r.warehouseIds, warehouses, locale);
  const money = (v: number) => formatMoneyExact(v, currency, locale);
  const srcLabel = (s: StockCostSource) => tssr(locale, `ssr.src.${s}`);

  const tiles: HubKpi[] = [
    { id: "items", icon: Package, tone: "blue", label: tssr(locale, "ssr.kpi.items"), value: formatCount(rows.length, locale), footer: tssr(locale, "ssr.kpi.itemsFoot", { n: formatCount(withStock, locale) }), valueTone: "neutral" },
    { id: "qty", icon: Boxes, tone: "green", label: tssr(locale, "ssr.kpi.qty"), value: qtyFmt(totals.qty), footer: tssr(locale, "ssr.kpi.qtyFoot"), valueTone: "neutral" },
    { id: "purchase", icon: Wallet, tone: "orange", label: tssr(locale, "ssr.kpi.purchase"), value: canSeeCost ? money(totals.purchaseValue) : tssr(locale, "ssr.masked"), footer: tssr(locale, "ssr.kpi.purchaseFoot"), valueTone: "neutral" },
    { id: "sale", icon: Coins, tone: "purple", label: tssr(locale, "ssr.kpi.sale"), value: money(totals.saleValue), footer: tssr(locale, "ssr.kpi.saleFoot"), valueTone: "neutral" },
  ];

  function exportCsv() {
    const head = [
      tssr(locale, "ssr.col.code"),
      tssr(locale, "ssr.col.name"),
      tssr(locale, "ssr.col.group"),
      tssr(locale, "ssr.col.warehouse"),
      `${tssr(locale, "ssr.col.sell")} (${currency})`,
      ...(canSeeCost ? [`${tssr(locale, "ssr.col.avg")} (${currency})`] : []),
      tssr(locale, "ssr.col.qty"),
      `${tssr(locale, "ssr.col.saleValue")} (${currency})`,
      ...(canSeeCost ? [`${tssr(locale, "ssr.col.last")} (${currency})`] : []),
    ];
    const lines = [head.map(csvCell).join(",")];
    for (const r of rows) {
      lines.push(
        [
          r.itemCode,
          locale === "ar" ? r.nameAr || r.nameEn : r.nameEn,
          groupLabel(r.category),
          whLabel(r),
          r.sellPrice,
          ...(canSeeCost ? [r.avgCost ?? ""] : []),
          r.qty,
          r.saleValue,
          ...(canSeeCost ? [r.lastCost ?? ""] : []),
        ]
          .map(csvCell)
          .join(","),
      );
    }
    downloadCsv(lines.join("\n"), `stock-search-${todayIsoDate()}.csv`);
    toast.push(tssr(locale, "ssr.exported"), "success");
  }

  const costCell = (r: StockSearchRow, kind: StockCostKind) => {
    const value = kind === "avg" ? r.avgCost : r.lastCost;
    const source = kind === "avg" ? r.avgSource : r.lastSource;
    if (!canSeeCost) return <span className="text-[var(--am-text-muted)]">{tssr(locale, "ssr.masked")}</span>;
    return (
      <span className="inline-flex items-center justify-end gap-1">
        <span
          dir="ltr"
          title={srcLabel(source)}
          className={cn(source === "manual" && "text-[var(--am-blue-700)] underline decoration-dotted", source === "catalog" && "text-[var(--am-text-secondary)]")}
        >
          {value == null ? "—" : num(value)}
        </span>
        <button
          type="button"
          data-row-ignore
          className="am-focus-ring relative z-[2] rounded-[6px] p-1 text-[var(--am-text-muted)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-blue-700)]"
          aria-label={tssr(locale, kind === "avg" ? "ssr.editAvg" : "ssr.editLast")}
          title={`${tssr(locale, kind === "avg" ? "ssr.editAvg" : "ssr.editLast")} (${kind === "avg" ? "F1" : "F2"})`}
          onClick={() => {
            setSelectedKey(r.key);
            openEdit(kind, r);
          }}
        >
          <PencilLine className="size-3.5" aria-hidden />
        </button>
      </span>
    );
  };

  const filterLabel = "text-[11px] font-bold text-[var(--am-text-secondary)]";

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={SearchCheck}
          title={tssr(locale, "ssr.title")}
          subtitle={tssr(locale, "ssr.subtitle")}
          actions={
            <>
              <CurrencySwitch value={currency} onChange={(c) => setCurrency(c as StockSearchCurrency)} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tssr(locale, "ssr.import")} title={tssr(locale, "ssr.import")}>
                <Upload className="size-4" aria-hidden />
                <span className="hidden xl:inline">{tssr(locale, "ssr.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={rows.length === 0} aria-label={tssr(locale, "ssr.export")} title={tssr(locale, "ssr.export")}>
                <Download className="size-4" aria-hidden />
                <span className="hidden xl:inline">{tssr(locale, "ssr.export")}</span>
              </button>
            </>
          }
        />
      </div>
      <FinanceKpiRow tiles={tiles} />
      <div className="relative z-[1] mt-3 flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <DashboardCard
          title={tssr(locale, "ssr.table.title")}
          icon={<SearchCheck className="size-3.5" aria-hidden />}
          headerTone="plain"
          className="min-h-0 flex-1"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        >
          <div className="grid min-w-0 gap-3 border-b border-[var(--am-border-default)] p-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <Segmented
                  value={field}
                  onChange={setField}
                  size="sm"
                  ariaLabel={tssr(locale, "ssr.title")}
                  options={[
                    { id: "name", label: tssr(locale, "ssr.byName") },
                    { id: "code", label: tssr(locale, "ssr.byCode") },
                  ]}
                />
              </div>
              <input
                ref={searchRef}
                type="search"
                className={HUB_INPUT}
                dir="auto"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tssr(locale, field === "name" ? "ssr.searchName" : "ssr.searchCode")}
                aria-label={tssr(locale, field === "name" ? "ssr.searchName" : "ssr.searchCode")}
              />
            </div>
            <label className="flex min-w-0 flex-col gap-1">
              <span className={filterLabel}>{tssr(locale, "ssr.warehouse")}</span>
              <select className={HUB_INPUT} value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                <option value="">{tssr(locale, "ssr.allWarehouses")}</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {locale === "ar" ? w.nameAr || w.nameEn : w.nameEn} ({w.code})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              <span className={filterLabel}>{tssr(locale, "ssr.group")}</span>
              <select className={HUB_INPUT} value={category} onChange={(e) => setCategory(e.target.value as ItemCategoryId | "")}>
                <option value="">{tssr(locale, "ssr.allGroups")}</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {groupLabel(c)}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex min-w-0 flex-col justify-end gap-1.5 text-[12px] text-[var(--am-text-primary)]">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" className="am-focus-ring size-4" checked={showZero} onChange={(e) => setShowZero(e.target.checked)} />
                {tssr(locale, "ssr.showZero")}
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" className="am-focus-ring size-4" checked={includeInactive} onChange={(e) => setIncludeInactive(e.target.checked)} />
                {tssr(locale, "ssr.inactive")}
              </label>
            </div>
          </div>

          {rows.length === 0 ? (
            <HubEmpty icon={SearchCheck} message={tssr(locale, "ssr.empty")} />
          ) : (
            <>
              <div className="hidden min-h-0 min-w-0 flex-1 overflow-auto md:block">
                <table className="w-full min-w-[1040px] text-[12.5px]">
                  <thead className={cn(HUB_THEAD, "sticky top-0 z-[3]")}>
                    <tr>
                      <th className={HUB_TH}>{tssr(locale, "ssr.col.code")}</th>
                      <th className={HUB_TH}>{tssr(locale, "ssr.col.name")}</th>
                      <th className={HUB_TH}>{tssr(locale, "ssr.col.group")}</th>
                      <th className={HUB_TH}>{tssr(locale, "ssr.col.warehouse")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{tssr(locale, "ssr.col.sell")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{tssr(locale, "ssr.col.avg")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{tssr(locale, "ssr.col.qty")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{tssr(locale, "ssr.col.saleValue")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{tssr(locale, "ssr.col.last")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((r) => {
                      const active = r.key === selectedKey;
                      return (
                        <RecordTableRow key={r.key} className={cn(active && "bg-[color-mix(in_srgb,var(--am-blue-700)_9%,transparent)]")}>
                          <td className={HUB_TD} id={`ssr-row-${r.key}`} onMouseDown={() => setSelectedKey(r.key)}>
                            <StretchedRecordLink href={itemDetailsHref(r.itemCode)} label={r.itemCode} className="font-mono font-bold text-[var(--am-blue-700)]">
                              <span dir="ltr">{r.itemCode}</span>
                            </StretchedRecordLink>
                          </td>
                          <td className={cn(HUB_TD, "max-w-[18rem]")}>
                            <span className="line-clamp-2">{locale === "ar" ? r.nameAr || r.nameEn : r.nameEn}</span>
                          </td>
                          <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{groupLabel(r.category)}</td>
                          <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{whLabel(r)}</td>
                          <td className={HUB_NUM} dir="ltr">{num(r.sellPrice)}</td>
                          <td className={HUB_NUM}>{costCell(r, "avg")}</td>
                          <td className={cn(HUB_NUM, "font-bold", r.qty < 0 && "text-[var(--am-danger-600)]")} dir="ltr">
                            {qtyFmt(r.qty)}
                          </td>
                          <td className={HUB_NUM} dir="ltr">{num(r.saleValue)}</td>
                          <td className={HUB_NUM}>{costCell(r, "last")}</td>
                        </RecordTableRow>
                      );
                    })}
                  </tbody>
                  <tfoot className="sticky bottom-0 z-[3]">
                    <tr className={HUB_TFOOT_ROW}>
                      <td className={HUB_TD} colSpan={4}>
                        {tssr(locale, "ssr.totalPurchase")}:{" "}
                        <span dir="ltr" className="tabular-nums">{canSeeCost ? money(totals.purchaseValue) : tssr(locale, "ssr.masked")}</span>
                      </td>
                      <td className={HUB_NUM} />
                      <td className={HUB_NUM} />
                      <td className={HUB_NUM} dir="ltr">{qtyFmt(totals.qty)}</td>
                      <td className={HUB_NUM} colSpan={2}>
                        {tssr(locale, "ssr.totalSale")}: <span dir="ltr">{money(totals.saleValue)}</span>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <ul className="flex flex-col divide-y divide-[var(--am-border-default)] md:hidden">
                {pageRows.map((r) => (
                  <li key={r.key}>
                    <RecordCardLink href={itemDetailsHref(r.itemCode)} label={r.itemCode} className="flex flex-col gap-1 px-3.5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                          {r.itemCode}
                        </span>
                        <span className="text-[13px] font-bold tabular-nums" dir="ltr">
                          {qtyFmt(r.qty)}
                        </span>
                      </div>
                      <p className="min-w-0 truncate text-[12.5px]">{locale === "ar" ? r.nameAr || r.nameEn : r.nameEn}</p>
                      <p className="min-w-0 truncate text-[11.5px] text-[var(--am-text-secondary)]">
                        {groupLabel(r.category)} · {whLabel(r)}
                      </p>
                      <p className="flex flex-wrap justify-between gap-x-3 text-[12px] tabular-nums text-[var(--am-text-secondary)]">
                        <span>
                          {tssr(locale, "ssr.col.sell")}: <span dir="ltr">{num(r.sellPrice)}</span>
                        </span>
                        {canSeeCost ? (
                          <span>
                            {tssr(locale, "ssr.col.avg")}: <span dir="ltr">{r.avgCost == null ? "—" : num(r.avgCost)}</span>
                          </span>
                        ) : null}
                      </p>
                    </RecordCardLink>
                  </li>
                ))}
                <li className="flex flex-col gap-1 bg-[var(--am-surface-page)] px-3.5 py-3 text-[12.5px] font-bold">
                  <span>
                    {tssr(locale, "ssr.totalPurchase")}: <span dir="ltr">{canSeeCost ? money(totals.purchaseValue) : tssr(locale, "ssr.masked")}</span>
                  </span>
                  <span>
                    {tssr(locale, "ssr.totalSale")}: <span dir="ltr">{money(totals.saleValue)}</span>
                  </span>
                </li>
              </ul>
              {pages > 1 ? (
                <div className="flex items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-3 py-2 text-[12px] text-[var(--am-text-secondary)]">
                  <span>
                    {tls(locale, "ls.table.page")} {formatCount(page + 1, locale)} {tls(locale, "ls.table.of")} {formatCount(pages, locale)}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
                      disabled={page === 0}
                      onClick={() => setPage(page - 1)}
                      aria-label={tls(locale, "ls.table.prev")}
                    >
                      <ChevronLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
                      disabled={page >= pages - 1}
                      onClick={() => setPage(page + 1)}
                      aria-label={tls(locale, "ls.table.next")}
                    >
                      <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden />
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
          <div className="hidden border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-1.5 text-[11px] font-bold text-[var(--am-text-secondary)] md:block">
            {tssr(locale, "ssr.keys")}
          </div>
        </DashboardCard>
        {canSeeCost && totals.unpricedRows > 0 ? <HubNotice tone="info">{tssr(locale, "ssr.unpriced", { n: formatCount(totals.unpricedRows, locale) })}</HubNotice> : null}
        <p className="text-[11px] text-[var(--am-text-muted)]">{tssr(locale, "ssr.honesty")}</p>
      </div>

      <StockCostDialog
        editing={editing}
        currency={currency}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          toast.push(tssr(locale, "ssr.saved"), "success");
        }}
      />

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tssr(locale, "ssr.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tssr(locale, "ssr.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tssr(locale, "ssr.importUnavailable")}
        </p>
      </ModalDialog>
    </FinanceHome>
  );
}

export function StockSearchWorkspace() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
