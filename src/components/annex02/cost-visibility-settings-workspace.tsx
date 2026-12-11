"use client";

import { useMemo, useState } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ta2, type Annex02Key } from "@/i18n/annex02";
import { tsRole } from "@/i18n/settings";
import {
  COST_VISIBILITY_CLASSES,
  DEFAULT_COST_VISIBILITY_BY_ROLE,
  getCostVisibilityPrefs,
  setRoleCostVisibility,
  type CostVisibilityClass,
} from "@/lib/cost-visibility";
import { ANNEX_USER_ROLES } from "@/lib/settings/users-settings-store";
import type { AnnexUserRole } from "@/types/settings";
import { useLocale } from "@/providers/locale-provider";

const CLASS_LABEL: Record<CostVisibilityClass, Annex02Key> = {
  item_cost: "annex02.cvp.class.item_cost",
  profitability: "annex02.cvp.class.profitability",
  supplier_commercial: "annex02.cvp.class.supplier_commercial",
  partner_capital: "annex02.cvp.class.partner_capital",
  cash_detail: "annex02.cvp.class.cash_detail",
};

function CostVisibilityInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const [role, setRole] = useState<AnnexUserRole>("sales");
  const [tick, setTick] = useState(0);

  const matrix = useMemo(() => {
    void tick;
    const prefs = getCostVisibilityPrefs().byRole[role] ?? {};
    const base = { ...DEFAULT_COST_VISIBILITY_BY_ROLE[role] };
    for (const key of COST_VISIBILITY_CLASSES) {
      if (prefs[key] !== undefined) base[key] = prefs[key]!;
    }
    return base;
  }, [role, tick]);

  function toggle(costClass: CostVisibilityClass) {
    setRoleCostVisibility(role, { [costClass]: !matrix[costClass] });
    setTick((n) => n + 1);
  }

  function save() {
    toast.push(ta2(locale, "annex02.cvp.saved"));
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div>
        <h1 className="am-text-page-title">{ta2(locale, "annex02.cvp.title")}</h1>
        <p className="mt-1 max-w-3xl text-[12px] text-[var(--am-text-secondary)]">
          {ta2(locale, "annex02.cvp.subtitle")}
        </p>
        <p className="mt-2 text-[11.5px] text-[var(--am-text-muted)]">
          {ta2(locale, "annex02.cvp.honesty")}
        </p>
      </div>

      <PageSurface fill={false} className="p-4">
        <label className="block max-w-sm text-[11px] font-semibold text-[var(--am-text-muted)]">
          {ta2(locale, "annex02.cvp.role")}
          <SearchableEntitySelect
            className="am-focus-ring mt-1 w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            label={ta2(locale, "annex02.cvp.role")}
            value={role}
            options={ANNEX_USER_ROLES.map((r) => ({
              id: r,
              label: tsRole(locale, r),
            }))}
            onChange={(id) => setRole(id as AnnexUserRole)}
          />
        </label>

        <ul className="mt-4 space-y-2">
          {COST_VISIBILITY_CLASSES.map((costClass) => (
            <li
              key={costClass}
              className="flex items-center justify-between gap-3 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 py-2.5"
            >
              <span className="text-[13px] text-[var(--am-text-primary)]">
                {ta2(locale, CLASS_LABEL[costClass])}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={matrix[costClass]}
                className={`am-focus-ring relative h-7 w-12 rounded-full transition-colors ${
                  matrix[costClass]
                    ? "bg-[var(--am-blue-700)]"
                    : "bg-[var(--am-border-strong)]"
                }`}
                onClick={() => toggle(costClass)}
              >
                <span
                  className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-transform ${
                    matrix[costClass] ? "start-5" : "start-0.5"
                  }`}
                />
              </button>
            </li>
          ))}
        </ul>

        <SaveRow locale={locale} onSave={save} />
      </PageSurface>
    </PageFrame>
  );
}

function SaveRow({
  locale,
  onSave,
}: {
  locale: "en" | "ar";
  onSave: () => void;
}) {
  return (
    <div className="mt-4 flex justify-end">
      <button
        type="button"
        className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-4 text-[12.5px] font-semibold text-white"
        onClick={onSave}
      >
        {ta2(locale, "annex02.cvp.save")}
      </button>
    </div>
  );
}

export function CostVisibilitySettingsWorkspace() {
  return (
    <ToastProvider>
      <CostVisibilityInner />
    </ToastProvider>
  );
}