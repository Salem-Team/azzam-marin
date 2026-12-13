"use client";

"use no memo";

import { useMemo, useState } from "react";
import { Check, Eye, EyeOff, Grid3x3, Lock, RotateCcw, ShieldAlert, SlidersHorizontal, Sparkles, UserCog } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import {
  ROLE_COLORS,
  ROLE_ICONS,
  SaveBar,
  SettingsHistoryCard,
  SettingsPage,
  Switch,
} from "@/components/settings/settings-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { SELECT_CLASS, TH, THEAD } from "@/components/warehouses/warehouses-shared";
import { tsRole } from "@/i18n/settings";
import { tsx, type SettingsHubKey } from "@/i18n/settings-hub";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import {
  COST_VISIBILITY_CLASSES,
  DEFAULT_COST_VISIBILITY_BY_ROLE,
  saveCostVisibilityPrefs,
  useCostVisibilityPrefs,
  type CostVisibilityClass,
  type CostVisibilityPrefs,
} from "@/lib/cost-visibility";
import { formatCount } from "@/lib/format";
import { setDemoPersona, useDemoPersona, type DemoPersonaId } from "@/lib/settings/demo-persona-store";
import {
  costMatrixDiff,
  costMatrixSummary,
  isLockedCostCell,
  resolveCostMatrix,
  settingsEvents,
  SETTINGS_ROLES,
  type CostMatrix,
} from "@/lib/settings/settings-hub";
import { useLocale } from "@/providers/locale-provider";
import type { AnnexUserRole } from "@/types/settings";

const classLabel = (l: "en" | "ar", c: CostVisibilityClass) => tsx(l, `sx.cv.class.${c}` as SettingsHubKey);
const classDesc = (l: "en" | "ar", c: CostVisibilityClass) => tsx(l, `sx.cv.class.${c}.desc` as SettingsHubKey);

/** Prefs that hold only the cells differing from the Annex 02 defaults. */
function matrixToPrefs(m: CostMatrix): CostVisibilityPrefs {
  const byRole: CostVisibilityPrefs["byRole"] = {};
  for (const r of SETTINGS_ROLES) {
    for (const c of COST_VISIBILITY_CLASSES) {
      if (m[r][c] !== DEFAULT_COST_VISIBILITY_BY_ROLE[r][c]) byRole[r] = { ...(byRole[r] ?? {}), [c]: m[r][c] };
    }
  }
  return { byRole };
}

function CostVisibilityInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const prefs = useCostVisibilityPrefs();
  const persona = useDemoPersona();
  const activity = useClientActivity();
  const saved = useMemo(() => resolveCostMatrix(prefs), [prefs]);
  const [draft, setDraft] = useState<CostMatrix | null>(null);
  const [confirm, setConfirm] = useState(false);
  const matrix = draft ?? saved;
  const changes = costMatrixDiff(saved, matrix);
  const summary = costMatrixSummary(matrix);
  const history = useMemo(() => settingsEvents(activity, ["cost_visibility"], 6), [activity]);

  function setCell(role: AnnexUserRole, c: CostVisibilityClass, v: boolean) {
    if (isLockedCostCell(role)) return;
    setDraft((d) => {
      const base = d ?? saved;
      return { ...base, [role]: { ...base[role], [c]: v } };
    });
  }

  function resetRole(role: AnnexUserRole) {
    setDraft((d) => ({ ...(d ?? saved), [role]: { ...DEFAULT_COST_VISIBILITY_BY_ROLE[role] } }));
  }

  function resetAll() {
    setDraft(resolveCostMatrix({ byRole: {} }));
  }

  function commit() {
    saveCostVisibilityPrefs(matrixToPrefs(matrix), changes);
    setDraft(null);
    setConfirm(false);
    toast.push(tsx(locale, "sx.saved"));
  }

  const personaLabel = persona === "all" ? tsx(locale, "sx.users.personaAll") : tsRole(locale, persona);

  return (
    <SettingsPage
      icon={SlidersHorizontal}
      title={tsx(locale, "sx.cv.title")}
      subtitle={tsx(locale, "sx.cv.tagline")}
      kpiCount={5}
      kpis={
        <>
          <KpiTile icon={Grid3x3} tone="blue" label={tsx(locale, "sx.cv.kpi.cells")} value={formatCount(summary.cells, locale)} footer={tsx(locale, "sx.cv.kpi.cellsFoot")} />
          <KpiTile icon={Eye} tone="green" label={tsx(locale, "sx.cv.kpi.visible")} value={formatCount(summary.visible, locale)} footer={`${Math.round((summary.visible / summary.cells) * 100)}%`} />
          <KpiTile icon={EyeOff} tone="red" valueTone="neutral" label={tsx(locale, "sx.cv.kpi.hidden")} value={formatCount(summary.hidden, locale)} footer={`${Math.round((summary.hidden / summary.cells) * 100)}%`} />
          <KpiTile icon={Sparkles} tone="orange" valueTone={summary.overrides ? "orange" : "neutral"} label={tsx(locale, "sx.cv.kpi.overrides")} value={formatCount(summary.overrides, locale)} footer={tsx(locale, "sx.cv.kpi.overridesFoot")} />
          <KpiTile icon={UserCog} tone="purple" valueTone="neutral" label={tsx(locale, "sx.cv.kpi.persona")} value={personaLabel} href="/settings/users" footer={tsx(locale, "sx.cv.preview")} />
        </>
      }
      honesty={tsx(locale, "sx.cv.honesty")}
    >
      <div className="am-set-split-grid">
        <div>
          <DashboardCard
            title={tsx(locale, "sx.cv.matrix")}
            icon={<Grid3x3 className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="h-full"
            bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-0"
            action={
              <span className="flex items-center gap-2 pe-2">
                <label className="sr-only" htmlFor="cv-persona">
                  {tsx(locale, "sx.cv.preview")}
                </label>
                <select id="cv-persona" value={persona} onChange={(e) => setDemoPersona(e.target.value as DemoPersonaId)} className={SELECT_CLASS}>
                  <option value="all">{tsx(locale, "sx.users.personaAll")}</option>
                  {SETTINGS_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {tsx(locale, "sx.cv.preview")}: {tsRole(locale, r)}
                    </option>
                  ))}
                </select>
                <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring whitespace-nowrap" onClick={resetAll}>
                  <RotateCcw className="size-3.5" aria-hidden />
                  <span className="max-sm:sr-only">{tsx(locale, "sx.cv.reset")}</span>
                </button>
              </span>
            }
          >
            {/* Desktop matrix */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[720px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tsx(locale, "sx.cv.role")}</th>
                    {COST_VISIBILITY_CLASSES.map((c) => (
                      <th key={c} className={cn(TH, "whitespace-normal text-center normal-case")} title={classDesc(locale, c)}>
                        {classLabel(locale, c)}
                      </th>
                    ))}
                    <th className={TH}>
                      <span className="sr-only">{tsx(locale, "sx.cv.resetRole")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--am-border-default)]">
                  {SETTINGS_ROLES.map((r) => {
                    const Icon = ROLE_ICONS[r];
                    const locked = isLockedCostCell(r);
                    const roleChanged = COST_VISIBILITY_CLASSES.some((c) => matrix[r][c] !== DEFAULT_COST_VISIBILITY_BY_ROLE[r][c]);
                    return (
                      <tr key={r} className={cn(persona === r && "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]")}>
                        <td className="px-3 py-2.5">
                          <span className="flex items-center gap-2">
                            <span
                              className="inline-flex size-7 items-center justify-center rounded-[8px]"
                              style={{ color: ROLE_COLORS[r], background: `color-mix(in srgb, ${ROLE_COLORS[r]} 10%, var(--am-surface-raised))` }}
                            >
                              <Icon className="size-3.5" aria-hidden />
                            </span>
                            <span className="font-bold text-[var(--am-text-primary)]">{tsRole(locale, r)}</span>
                            {locked ? <Lock className="size-3 text-[var(--am-text-muted)]" aria-label={tsx(locale, "sx.cv.locked")} /> : null}
                          </span>
                        </td>
                        {COST_VISIBILITY_CLASSES.map((c) => {
                          const v = matrix[r][c];
                          const pending = v !== saved[r][c];
                          const overridden = v !== DEFAULT_COST_VISIBILITY_BY_ROLE[r][c];
                          return (
                            <td key={c} className="px-3 py-2.5 text-center">
                              <span className="relative inline-flex">
                                <Switch
                                  size="sm"
                                  checked={v}
                                  disabled={locked}
                                  disabledReason={tsx(locale, "sx.cv.locked")}
                                  onChange={(next) => setCell(r, c, next)}
                                  label={`${tsRole(locale, r)} · ${classLabel(locale, c)}`}
                                />
                                {pending || overridden ? (
                                  <span
                                    className={cn(
                                      "absolute -end-1.5 -top-1 size-2 rounded-full ring-2 ring-[var(--am-surface-raised)]",
                                      pending ? "bg-[var(--am-warning-600)]" : "bg-[var(--am-purple-600)]",
                                    )}
                                    title={tsx(locale, pending ? "sx.unsaved" : "sx.cv.changed")}
                                    aria-hidden
                                  />
                                ) : null}
                              </span>
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-end">
                          {!locked && roleChanged ? (
                            <button
                              type="button"
                              onClick={() => resetRole(r)}
                              title={tsx(locale, "sx.cv.resetRole")}
                              className="am-focus-ring inline-flex size-7 items-center justify-center rounded-[6px] text-[var(--am-text-muted)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-blue-700)]"
                            >
                              <RotateCcw className="size-3.5" aria-hidden />
                              <span className="sr-only">{tsx(locale, "sx.cv.resetRole")}</span>
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile: one card per role */}
            <ul className="flex flex-col gap-2 p-3 md:hidden">
              {SETTINGS_ROLES.map((r) => {
                const Icon = ROLE_ICONS[r];
                const locked = isLockedCostCell(r);
                return (
                  <li key={r} className="rounded-[10px] border border-[var(--am-border-default)] p-2.5">
                    <p className="mb-1.5 flex items-center gap-2 text-[13px] font-bold text-[var(--am-text-primary)]">
                      <Icon className="size-4" style={{ color: ROLE_COLORS[r] }} aria-hidden />
                      {tsRole(locale, r)}
                      {locked ? <Lock className="size-3 text-[var(--am-text-muted)]" aria-hidden /> : null}
                    </p>
                    <ul className="flex flex-col gap-1.5">
                      {COST_VISIBILITY_CLASSES.map((c) => (
                        <li key={c} className="flex items-center justify-between gap-2 text-[12px] text-[var(--am-text-secondary)]">
                          <span className="min-w-0 truncate">{classLabel(locale, c)}</span>
                          <Switch size="sm" checked={matrix[r][c]} disabled={locked} disabledReason={tsx(locale, "sx.cv.locked")} onChange={(next) => setCell(r, c, next)} label={`${tsRole(locale, r)} · ${classLabel(locale, c)}`} />
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>

            <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--am-border-default)] px-3 py-2 text-[11px] text-[var(--am-text-muted)]">
              <span className="flex items-center gap-1.5">
                <Lock className="size-3" aria-hidden />
                {tsx(locale, "sx.cv.locked")}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[var(--am-purple-600)]" aria-hidden />
                {tsx(locale, "sx.cv.changed")}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[var(--am-warning-600)]" aria-hidden />
                {tsx(locale, "sx.unsaved")}
              </span>
            </div>
            <div className="px-3 pb-3">
              <SaveBar dirty={changes.length > 0} onSave={() => setConfirm(true)} onDiscard={() => setDraft(null)} />
            </div>
          </DashboardCard>
        </div>

        <div className="flex flex-col gap-3">
          <DashboardCard title={tsx(locale, "sx.cv.byClass")} icon={<ShieldAlert className="size-[18px]" aria-hidden />} headerTone="plain" className="!h-auto !flex-none" bodyClassName="flex flex-col gap-2.5 p-3.5">
            {COST_VISIBILITY_CLASSES.map((c) => {
              const n = summary.byClass[c];
              return (
                <div key={c}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate text-[12px] font-bold text-[var(--am-text-primary)]">{classLabel(locale, c)}</span>
                      <span className="block truncate text-[10.5px] text-[var(--am-text-muted)]">{classDesc(locale, c)}</span>
                    </span>
                    <span className="text-[12px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                      {n}/{SETTINGS_ROLES.length}
                    </span>
                  </div>
                  <div className="mt-1 flex gap-0.5" aria-hidden>
                    {SETTINGS_ROLES.map((r) => (
                      <span
                        key={r}
                        className="h-1.5 flex-1 rounded-full"
                        style={{ background: matrix[r][c] ? ROLE_COLORS[r] : "var(--am-border-default)" }}
                        title={tsRole(locale, r)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </DashboardCard>
          <SettingsHistoryCard events={history} entityType="cost_visibility" className="!h-auto flex-1" />
        </div>
      </div>

      {confirm ? (
        <ModalDialog
          open
          onClose={() => setConfirm(false)}
          size="md"
          variant="brand"
          icon={<ShieldAlert className="size-5" aria-hidden />}
          title={tsx(locale, "sx.cv.confirmTitle")}
          subtitle={`${changes.length}`}
          bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
          footer={
            <div className="flex w-full justify-end gap-2">
              <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirm(false)}>
                {tsx(locale, "sx.cancel")}
              </button>
              <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={commit}>
                <Check className="size-4" aria-hidden />
                {tsx(locale, "sx.save")}
              </button>
            </div>
          }
        >
          <p className="mb-2 text-[12.5px] font-semibold text-[var(--am-text-secondary)]">{tsx(locale, "sx.cv.confirmBody")}</p>
          <ul className="flex flex-col gap-1.5">
            {changes.map((ch) => (
              <li key={`${ch.role}.${ch.costClass}`} className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 py-1.5 text-[12px]">
                <span className="min-w-0">
                  <span className="font-bold text-[var(--am-text-primary)]">{tsRole(locale, ch.role)}</span>
                  <span className="text-[var(--am-text-muted)]"> · {classLabel(locale, ch.costClass)}</span>
                </span>
                <span className={cn("inline-flex shrink-0 items-center gap-1 font-bold", ch.to ? "text-[var(--am-blue-700)]" : "text-[var(--am-danger-600)]")}>
                  {ch.to ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
                  {tsx(locale, ch.to ? "sx.cv.on" : "sx.cv.off")}
                </span>
              </li>
            ))}
          </ul>
        </ModalDialog>
      ) : null}
    </SettingsPage>
  );
}

export function CostVisibilityHub() {
  return (
    <ToastProvider>
      <CostVisibilityInner />
    </ToastProvider>
  );
}
