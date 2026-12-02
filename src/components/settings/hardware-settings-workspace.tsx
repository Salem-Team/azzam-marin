"use client";

import { AlertTriangle } from "lucide-react";
import { useState } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ts } from "@/i18n/settings";
import { to } from "@/i18n/ops";
import {
  updateHardwareSettings,
  useHardwareSettings,
  type HardwareSettingsPatch,
} from "@/lib/settings/hardware-settings-store";
import { useLocale } from "@/providers/locale-provider";

function HardwareInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const saved = useHardwareSettings();
  const [form, setForm] = useState<HardwareSettingsPatch>(() => ({
    barcodeScannerModel: saved.barcodeScannerModel,
    labelPrinterHost: saved.labelPrinterHost,
    scaleComPort: saved.scaleComPort,
    cashDrawerEnabled: saved.cashDrawerEnabled,
    notes: saved.notes,
  }));
  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  function save() {
    updateHardwareSettings(form);
    toast.push(ts(locale, "set.hw.saved"));
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div>
        <h1 className="am-text-page-title">{ts(locale, "set.hw.title")}</h1>
        <p className="mt-1 max-w-2xl text-[12px] text-[var(--am-text-secondary)]">
          {ts(locale, "set.hw.hint")}
        </p>
      </div>
      <div
        role="status"
        className="flex items-start gap-2 rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-warning-600)_40%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12.5px]"
      >
        <AlertTriangle
          className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]"
          aria-hidden
        />
        <span>{ts(locale, "set.hw.banner")}</span>
      </div>
      <PageSurface fill={false} className="p-4 md:p-5">
        <div className="mb-3 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--am-text-secondary)]">
          <span className="rounded-full bg-[var(--am-surface-base)] px-2 py-0.5">
            {ts(locale, "set.hw.nonOperational")}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["barcodeScannerModel", "set.hw.scanner"],
              ["labelPrinterHost", "set.hw.printer"],
              ["scaleComPort", "set.hw.scale"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {ts(locale, label)}
              </span>
              <input
                className={inputClass}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            </label>
          ))}
          <label className="flex items-center gap-2 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.cashDrawerEnabled}
              onChange={(e) =>
                setForm({ ...form, cashDrawerEnabled: e.target.checked })
              }
            />
            <span className="text-[12.5px]">{ts(locale, "set.hw.drawer")}</span>
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
              {ts(locale, "set.hw.notes")}
            </span>
            <textarea
              className={`${inputClass} min-h-[80px] resize-y`}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={3}
            />
          </label>
        </div>
        <div className="mt-4 flex justify-end border-t border-[var(--am-border-subtle)] pt-4">
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] bg-[var(--am-interaction)] px-4 text-[12.5px] font-semibold text-white"
            onClick={save}
          >
            {to(locale, "ops.save")}
          </button>
        </div>
      </PageSurface>
    </PageFrame>
  );
}

export function HardwareSettingsWorkspace() {
  return (
    <ToastProvider>
      <HardwareInner />
    </ToastProvider>
  );
}