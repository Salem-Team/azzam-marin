"use client";

import { useState } from "react";
import { Check, CircleAlert, Pencil, Plus, Tags, X } from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { HUB_INPUT, HUB_TD, HUB_TH, HUB_THEAD } from "@/components/finance/finance-hub-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { expenseErrorMessage, tex } from "@/i18n/expenses-hub";
import { cn } from "@/lib/cn";
import {
  createExpenseType,
  updateExpenseType,
  useExpenses,
  useExpenseTypes,
} from "@/lib/expenses-store";
import { formatCount } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";
import type { ExpenseTypeRecord } from "@/types/expense";

interface Draft {
  id: string | null;
  nameEn: string;
  nameAr: string;
}

export function ExpenseTypesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const types = useExpenseTypes();
  const expenses = useExpenses();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);

  const usage = (id: string) => expenses.filter((e) => e.expenseTypeId === id).length;

  function save() {
    if (!draft) return;
    try {
      if (draft.id) {
        const current = types.find((t) => t.id === draft.id);
        updateExpenseType(draft.id, { nameEn: draft.nameEn, nameAr: draft.nameAr, active: current?.active ?? true });
      } else {
        createExpenseType({ nameEn: draft.nameEn, nameAr: draft.nameAr, active: true });
      }
      toast.push(tex(locale, "ex.types.saved"), "success");
      setDraft(null);
      setError(null);
    } catch (e) {
      setError(expenseErrorMessage(locale, e));
    }
  }

  function toggle(t: ExpenseTypeRecord) {
    try {
      updateExpenseType(t.id, { nameEn: t.nameEn, nameAr: t.nameAr, active: !t.active });
    } catch (e) {
      toast.push(expenseErrorMessage(locale, e), "error");
    }
  }

  const editor = draft ? (
    <div className="flex flex-col gap-2 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex min-w-0 flex-col gap-1 text-[12px] font-bold text-[var(--am-text-secondary)]">
          {tex(locale, "ex.types.nameEn")}
          <input
            dir="ltr"
            className={HUB_INPUT}
            value={draft.nameEn}
            onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })}
            autoFocus
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-[12px] font-bold text-[var(--am-text-secondary)]">
          {tex(locale, "ex.types.nameAr")}
          <input dir="rtl" className={HUB_INPUT} value={draft.nameAr} onChange={(e) => setDraft({ ...draft, nameAr: e.target.value })} />
        </label>
      </div>
      {error ? (
        <p role="alert" className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--am-danger-600)]">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className="am-btn am-btn--secondary am-focus-ring"
          onClick={() => {
            setDraft(null);
            setError(null);
          }}
        >
          <X className="size-4" aria-hidden />
          {tex(locale, "ex.cancel")}
        </button>
        <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={save}>
          <Check className="size-4" aria-hidden />
          {tex(locale, "ex.types.save")}
        </button>
      </div>
    </div>
  ) : null;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      size="lg"
      variant="brand"
      icon={<Tags className="size-5" aria-hidden />}
      title={tex(locale, "ex.types.title")}
      footer={
        <div className="flex justify-between gap-2">
          <button
            type="button"
            className="am-btn am-btn--secondary am-focus-ring"
            onClick={() => {
              setDraft({ id: null, nameEn: "", nameAr: "" });
              setError(null);
            }}
            disabled={Boolean(draft)}
          >
            <Plus className="size-4" aria-hidden />
            {tex(locale, "ex.types.add")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onClose}>
            {tex(locale, "ex.done")}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {draft && !draft.id ? editor : null}
        <div className="overflow-x-auto rounded-[10px] border border-[var(--am-border-default)]">
          <table className="w-full min-w-[520px] text-[12.5px]">
            <thead className={HUB_THEAD}>
              <tr>
                <th className={HUB_TH}>{tex(locale, "ex.col.type")}</th>
                <th className={cn(HUB_TH, "text-end")}>{tex(locale, "ex.types.used")}</th>
                <th className={HUB_TH}>{tex(locale, "ex.col.status")}</th>
                <th className={cn(HUB_TH, "text-end")}>
                  <span className="sr-only">{tex(locale, "ex.types.edit")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {types.map((t) =>
                draft?.id === t.id ? (
                  <tr key={t.id} className="border-t border-[var(--am-border-default)]">
                    <td colSpan={4} className="p-2">
                      {editor}
                    </td>
                  </tr>
                ) : (
                  <tr key={t.id} className="border-t border-[var(--am-border-default)]">
                    <td className={HUB_TD}>
                      <p className="font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? t.nameAr : t.nameEn}</p>
                      <p className="text-[11px] text-[var(--am-text-muted)]">
                        <span dir="ltr" className="font-mono">
                          {t.code}
                        </span>{" "}
                        · {locale === "ar" ? t.nameEn : t.nameAr}
                      </p>
                    </td>
                    <td className={cn(HUB_TD, "text-end tabular-nums")}>{formatCount(usage(t.id), locale)}</td>
                    <td className={HUB_TD}>
                      <StatusBadge tone={t.active ? "approved" : "out"} label={tex(locale, t.active ? "ex.types.active" : "ex.types.inactive")} />
                    </td>
                    <td className={cn(HUB_TD, "whitespace-nowrap text-end")}>
                      <button
                        type="button"
                        className="am-focus-ring me-2 inline-flex items-center gap-1 rounded-[6px] px-1.5 py-1 text-[12px] font-bold text-[var(--am-blue-700)] hover:underline"
                        onClick={() => {
                          setDraft({ id: t.id, nameEn: t.nameEn, nameAr: t.nameAr });
                          setError(null);
                        }}
                        disabled={Boolean(draft)}
                      >
                        <Pencil className="size-3.5" aria-hidden />
                        {tex(locale, "ex.types.edit")}
                      </button>
                      <button
                        type="button"
                        className="am-focus-ring rounded-[6px] px-1.5 py-1 text-[12px] font-bold text-[var(--am-text-secondary)] hover:underline"
                        onClick={() => toggle(t)}
                        disabled={Boolean(draft)}
                      >
                        {tex(locale, t.active ? "ex.types.deactivate" : "ex.types.activate")}
                      </button>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </div>
    </ModalDialog>
  );
}
