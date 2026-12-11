"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Download, Plus, Upload } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tp } from "@/i18n/pricing";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { isoDateInRange, type DateRangeValue } from "@/lib/date-range";
import { formatIsoDate } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import {
  PriceListError,
  createPriceList,
  setPriceListItemPrice,
  updatePriceList,
  usePriceLists,
} from "@/lib/price-lists-store";
import { exportPriceListsCsv } from "@/lib/pricing-export";
import { useLocale } from "@/providers/locale-provider";
import type {
  PriceList,
  PriceListFormValues,
  PriceListStatus,
  PricingCurrency,
} from "@/types/pricing";

const inputClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

const EMPTY_LIST: PriceListFormValues = {
  code: "",
  nameEn: "",
  nameAr: "",
  currency: "USD",
  status: "active",
};

function PriceListsInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const lists = usePriceLists();
  const catalog = useItems();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(lists[0]?.id ?? null);
  const [listOpen, setListOpen] = useState(false);
  const [editing, setEditing] = useState<PriceList | null>(null);
  const [listForm, setListForm] = useState<PriceListFormValues>(EMPTY_LIST);
  const [priceOpen, setPriceOpen] = useState(false);
  const [priceListId, setPriceListId] = useState("");
  const [itemId, setItemId] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState<PricingCurrency>("USD");
  const [effectiveFrom, setEffectiveFrom] = useState(todayIsoDate());
  const [effectiveTo, setEffectiveTo] = useState("");
  const [importNote, setImportNote] = useState(false);
  const [formError, setFormError] = useState("");

  const currencyOptions = useMemo(
    () => [
      { id: "USD", label: "USD" },
      { id: "EGP", label: "EGP" },
    ],
    [],
  );

  const listStatusOptions = useMemo(
    () => [
      { id: "active", label: tp(locale, "pricing.lists.active") },
      { id: "inactive", label: tp(locale, "pricing.lists.inactive") },
    ],
    [locale],
  );

  const catalogItemOptions = useMemo(
    () =>
      catalog.map((c) => ({
        id: c.id,
        label: `${c.itemCode} — ${locale === "ar" ? c.nameAr : c.nameEn}`,
        secondary: c.itemCode,
        keywords: [c.itemCode, c.nameEn, c.nameAr, c.barcode ?? ""].join(" "),
      })),
    [catalog, locale],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lists.filter((l) => {
      if (period && !isoDateInRange(l.updatedAt.slice(0, 10), period)) return false;
      if (!q) return true;
      return [l.code, l.nameEn, l.nameAr].join(" ").toLowerCase().includes(q);
    });
  }, [lists, query, period]);

  function openCreateList() {
    setEditing(null);
    setListForm({ ...EMPTY_LIST });
    setFormError("");
    setListOpen(true);
  }

  function openEditList(list: PriceList) {
    setEditing(list);
    setListForm({
      code: list.code,
      nameEn: list.nameEn,
      nameAr: list.nameAr,
      currency: list.currency,
      status: list.status,
    });
    setFormError("");
    setListOpen(true);
  }

  function saveList() {
    try {
      if (editing) updatePriceList(editing.id, listForm);
      else createPriceList(listForm);
      toast.push(to(locale, "ops.saveSuccess"));
      setListOpen(false);
    } catch (err) {
      const msg =
        err instanceof PriceListError && err.code === "duplicate-code"
          ? to(locale, "ops.duplicateCode")
          : to(locale, "ops.saveError");
      setFormError(msg);
      toast.push(msg, "error");
    }
  }

  function openSetPrice(list: PriceList) {
    setPriceListId(list.id);
    setItemId(catalog[0]?.id ?? "");
    setCurrency(list.currency);
    setPrice("");
    setEffectiveFrom(todayIsoDate());
    setEffectiveTo("");
    setPriceOpen(true);
  }

  function savePrice() {
    try {
      const n = Number(price);
      if (!itemId || !Number.isFinite(n)) {
        toast.push(to(locale, "ops.required"), "error");
        return;
      }
      setPriceListItemPrice(
        priceListId,
        itemId,
        n,
        currency,
        effectiveFrom,
        effectiveTo.trim() || null,
      );
      toast.push(to(locale, "ops.saveSuccess"));
      setPriceOpen(false);
    } catch {
      toast.push(to(locale, "ops.saveError"), "error");
    }
  }

  function handleExport() {
    const csv = exportPriceListsCsv(filtered, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-price-lists-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(tp(locale, "pricing.lists.toast.exported"));
  }

  function statusLabel(status: PriceListStatus) {
    return status === "active"
      ? tp(locale, "pricing.lists.active")
      : tp(locale, "pricing.lists.inactive");
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{tp(locale, "pricing.lists.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={() => setImportNote(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tp(locale, "pricing.lists.import")}
          </button>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={handleExport}
            disabled={filtered.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {tp(locale, "pricing.lists.export")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary am-focus-ring"
            onClick={openCreateList}
          >
            <Plus className="size-3.5" aria-hidden />
            {tp(locale, "pricing.lists.add")}
          </button>
        </div>
      </div>

      <PageSurface fill={false} className="overflow-hidden">
        <div className="border-b border-[var(--am-border-default)] p-3">
          <input
            className={inputClass}
            placeholder={to(locale, "ops.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {filtered.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {to(locale, "ops.empty")}
          </p>
        ) : (
          <ul className="divide-y divide-[var(--am-border-default)]">
            {filtered.map((list) => {
              const open = expandedId === list.id;
              const name = locale === "ar" ? list.nameAr : list.nameEn;
              return (
                <li key={list.id}>
                  <div className="flex flex-wrap items-center gap-2 px-3 py-3">
                    <button
                      type="button"
                      className="am-focus-ring inline-flex size-8 items-center justify-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]"
                      aria-expanded={open}
                      onClick={() => setExpandedId(open ? null : list.id)}
                    >
                      <ChevronDown
                        className={`size-4 transition-transform ${open ? "rotate-180" : ""}`}
                        aria-hidden
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">
                        <span dir="ltr">{list.code}</span> — {name}
                      </p>
                      <p className="text-[11.5px] text-[var(--am-text-secondary)]">
                        {list.currency} · {list.items.length}{" "}
                        {tp(locale, "pricing.lists.items")} ·{" "}
                        <span dir="ltr">{formatIsoDate(list.updatedAt.slice(0, 10), locale)}</span>
                      </p>
                    </div>
                    <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-semibold">
                      {statusLabel(list.status)}
                    </span>
                    <button
                      type="button"
                      className="am-focus-ring h-8 rounded-[var(--am-radius-md)] border px-2.5 text-[12px] font-semibold"
                      onClick={() => openEditList(list)}
                    >
                      {tp(locale, "pricing.lists.edit")}
                    </button>
                    <button
                      type="button"
                      className="am-focus-ring h-8 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-2.5 text-[12px] font-semibold text-white"
                      onClick={() => openSetPrice(list)}
                    >
                      {tp(locale, "pricing.lists.setPrice")}
                    </button>
                  </div>
                  {open ? (
                    <div className="overflow-x-auto border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)]">
                      <table className="w-full min-w-[36rem] text-start text-[12.5px]">
                        <thead className="am-table-head">
                          <tr>
                            <th className="px-3 py-2">{tp(locale, "pricing.lists.item")}</th>
                            <th className="px-3 py-2">{tp(locale, "pricing.lists.price")}</th>
                            <th className="px-3 py-2">{tp(locale, "pricing.lists.effectiveFrom")}</th>
                            <th className="px-3 py-2">{tp(locale, "pricing.lists.effectiveTo")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {list.items.length === 0 ? (
                            <tr>
                              <td
                                colSpan={4}
                                className="px-3 py-4 text-center text-[var(--am-text-secondary)]"
                              >
                                {to(locale, "ops.empty")}
                              </td>
                            </tr>
                          ) : (
                            list.items.map((row) => {
                              const item = catalog.find((c) => c.id === row.itemId);
                              const label =
                                locale === "ar"
                                  ? item?.nameAr ?? row.itemId
                                  : item?.nameEn ?? row.itemId;
                              return (
                                <tr
                                  key={row.itemId}
                                  className="border-t border-[var(--am-border-default)]"
                                >
                                  <td className="px-3 py-2">
                                    <span dir="ltr" className="font-mono text-[11px]">
                                      {item?.itemCode ?? row.itemId}
                                    </span>
                                    <span className="ms-2">{label}</span>
                                  </td>
                                  <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                                    {row.price} {row.currency}
                                  </td>
                                  <td className="px-3 py-2" dir="ltr">
                                    {formatIsoDate(row.effectiveFrom, locale)}
                                  </td>
                                  <td className="px-3 py-2" dir="ltr">
                                    {row.effectiveTo
                                      ? formatIsoDate(row.effectiveTo, locale)
                                      : "—"}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </PageSurface>

      <ModalDialog
        open={listOpen}
        onClose={() => setListOpen(false)}
        title={
          editing
            ? tp(locale, "pricing.lists.edit")
            : tp(locale, "pricing.lists.add")
        }
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
              onClick={() => setListOpen(false)}
            >
              {to(locale, "ops.cancel")}
            </button>
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={saveList}
            >
              {to(locale, "ops.save")}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {formError ? (
            <p className="text-[12px] text-[var(--am-danger-600)]">{formError}</p>
          ) : null}
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tp(locale, "pricing.lists.code")}
            </span>
            <input
              className={inputClass}
              value={listForm.code}
              onChange={(e) => setListForm((f) => ({ ...f, code: e.target.value }))}
              dir="ltr"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tp(locale, "pricing.lists.nameEn")}
            </span>
            <input
              className={inputClass}
              value={listForm.nameEn}
              onChange={(e) => setListForm((f) => ({ ...f, nameEn: e.target.value }))}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tp(locale, "pricing.lists.nameAr")}
            </span>
            <input
              className={inputClass}
              value={listForm.nameAr}
              onChange={(e) => setListForm((f) => ({ ...f, nameAr: e.target.value }))}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tp(locale, "pricing.lists.currency")}
              </span>
              <SearchableEntitySelect
                className={inputClass}
                label={tp(locale, "pricing.lists.currency")}
                value={listForm.currency}
                onChange={(id) =>
                  setListForm((f) => ({
                    ...f,
                    currency: id as PricingCurrency,
                  }))
                }
                options={currencyOptions}
                searchPlaceholder={to(locale, "ops.search")}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tp(locale, "pricing.lists.status")}
              </span>
              <SearchableEntitySelect
                className={inputClass}
                label={tp(locale, "pricing.lists.status")}
                value={listForm.status}
                onChange={(id) =>
                  setListForm((f) => ({
                    ...f,
                    status: id as PriceListStatus,
                  }))
                }
                options={listStatusOptions}
                searchPlaceholder={to(locale, "ops.search")}
              />
            </label>
          </div>
        </div>
      </ModalDialog>

      <ModalDialog
        open={priceOpen}
        onClose={() => setPriceOpen(false)}
        title={tp(locale, "pricing.lists.setPrice")}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
              onClick={() => setPriceOpen(false)}
            >
              {to(locale, "ops.cancel")}
            </button>
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={savePrice}
            >
              {to(locale, "ops.save")}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tp(locale, "pricing.lists.item")}
            </span>
            <EntitySelect
              quickCreate="item"
              className={inputClass}
              label={tp(locale, "pricing.lists.item")}
              value={itemId}
              onChange={setItemId}
              options={catalogItemOptions}
              searchPlaceholder={to(locale, "ops.search")}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tp(locale, "pricing.lists.price")}
              </span>
              <input
                className={inputClass}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                dir="ltr"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tp(locale, "pricing.lists.currency")}
              </span>
              <SearchableEntitySelect
                className={inputClass}
                label={tp(locale, "pricing.lists.currency")}
                value={currency}
                onChange={(id) => setCurrency(id as PricingCurrency)}
                options={currencyOptions}
                searchPlaceholder={to(locale, "ops.search")}
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tp(locale, "pricing.lists.effectiveFrom")}
              </span>
              <input
                type="date"
                className={inputClass}
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                dir="ltr"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tp(locale, "pricing.lists.effectiveTo")}
              </span>
              <input
                type="date"
                className={inputClass}
                value={effectiveTo}
                onChange={(e) => setEffectiveTo(e.target.value)}
                dir="ltr"
              />
            </label>
          </div>
        </div>
      </ModalDialog>

      <ModalDialog
        open={importNote}
        onClose={() => setImportNote(false)}
        title={tp(locale, "pricing.lists.import")}
        size="md"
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
          {tp(locale, "pricing.lists.importSoon")}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

export function PriceListsDirectory() {
  return (
    <ToastProvider>
      <PriceListsInner />
    </ToastProvider>
  );
}