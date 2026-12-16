"use client";

"use no memo";

import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Ban,
  Check,
  CircleAlert,
  Eye,
  FileSpreadsheet,
  Layers,
  NotebookPen,
  Pencil,
  Percent,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  X,
} from "lucide-react";

import {
  categoryLabel,
  changeText,
  formatSignedMoney,
  formatUnitPrice,
  itemTypeLabel,
  partyName,
  PctBadge,
  reasonLabel,
  REASON_COLORS,
  roundingLabel,
  SCOPE_COLORS,
  SCOPE_ICONS,
  scopeKindLabel,
  scopeText,
  SegmentedTabs,
  TH,
  THEAD,
} from "@/components/pricing/bulk-updates/bulk-updates-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { tbx, type BulkPriceUpdatesHubKey } from "@/i18n/bulk-price-updates-hub";
import {
  BULK_ROUNDINGS,
  bulkJobStats,
  computeBulkPreview,
  computeNewPrice,
  EMPTY_SCOPE,
  EXCLUDE_REASONS,
  inScope,
  jobToConfig,
  linePct,
  scopeIsComplete,
  type BulkJobConfig,
  type BulkPriceUpdateJobRecord,
  type BulkScopeKind,
} from "@/lib/bulk-price-updates-overview";
import {
  BulkPriceUpdateError,
  createBulkPriceUpdateJob,
  updateBulkPriceUpdateJob,
} from "@/lib/bulk-price-updates-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { formatCount } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { usePriceLists } from "@/lib/price-lists-store";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem, ItemCategoryId, ItemTypeId } from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import type { PriceList, PricingCurrency } from "@/types/pricing";
import { useFieldLabel } from "@/components/ui/use-field-label";
import { numberFormat } from "@/lib/intl-cache";

type Step = 0 | 1 | 2 | 3 | 4;
const STEPS: { key: BulkPriceUpdatesHubKey; icon: typeof Layers }[] = [
  { key: "bpx.f.step.list", icon: FileSpreadsheet },
  { key: "bpx.f.step.scope", icon: Target },
  { key: "bpx.f.step.change", icon: SlidersHorizontal },
  { key: "bpx.f.step.exclusions", icon: ShieldCheck },
  { key: "bpx.f.step.preview", icon: Eye },
];
const SCOPE_KINDS: Exclude<BulkScopeKind, "unrecorded">[] = ["all", "category", "brand", "item_type", "items"];
const PREVIEW_LIMIT = 150;
const REASON_MAX = 300;

/* ─────────────────────────── Primitives ─────────────────────────── */

const inputBase =
  "am-focus-ring w-full rounded-[10px] border bg-[var(--am-surface-raised)] text-[13px] text-[var(--am-text-primary)] am-transition-colors placeholder:text-[var(--am-text-muted)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]";

const cardSelected =
  "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-blue-700)]";
const cardIdle =
  "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))]";

function Field({
  label,
  required,
  hint,
  error,
  className,
  trailing,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  className?: string;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  const { fieldRef, labelId } = useFieldLabel();
  return (
    <div ref={fieldRef} className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <span id={labelId} className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
          {label}
          {required ? <span className="ms-0.5 text-[var(--am-danger-600)]" aria-hidden>*</span> : null}
        </span>
        {trailing}
      </div>
      {children}
      {error ? (
        <span role="alert" className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--am-danger-600)]">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden />
          {error}
        </span>
      ) : hint ? (
        <span className="text-[11px] text-[var(--am-text-muted)]">{hint}</span>
      ) : null}
    </div>
  );
}

function SectionCard({ step, title, icon: Icon, children, action }: { step: number; title: string; icon: typeof Layers; children: ReactNode; action?: ReactNode }) {
  const { locale } = useLocale();
  return (
    <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[0_1px_4px_rgba(8,60,130,0.05)]">
      <header className="flex items-center gap-2.5 border-b border-[var(--am-border-default)] px-4 py-2.5">
        <span className="inline-flex size-7 items-center justify-center rounded-[8px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <Icon className="size-4" aria-hidden />
        </span>
        <h3 className="flex-1 text-[13px] font-bold text-[var(--am-text-primary)]">{title}</h3>
        {action}
        <span className="text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)]">
          {formatCount(step + 1, locale)}/{formatCount(STEPS.length, locale)}
        </span>
      </header>
      <div className="flex flex-col gap-3.5 p-4">{children}</div>
    </section>
  );
}

function Switch({ checked, onChange, label, hint, meta }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string; meta?: ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn("am-focus-ring flex w-full items-start gap-3 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors", checked ? cardSelected : cardIdle)}
    >
      <span
        className={cn(
          "relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full am-transition-colors",
          checked ? "bg-[var(--am-blue-700)]" : "bg-[var(--am-border-default)]",
        )}
        aria-hidden
      >
        <span
          className={cn(
            "absolute top-0.5 size-4 rounded-full bg-white shadow-[var(--am-shadow-sm)] am-transition-colors",
            checked ? "end-0.5" : "start-0.5",
          )}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12.5px] font-bold text-[var(--am-text-primary)]">{label}</span>
        <span className="block text-[11px] text-[var(--am-text-muted)]">{hint}</span>
      </span>
      {meta}
    </button>
  );
}

function Chip({ selected, onClick, label, count, color, disabled }: { selected: boolean; onClick: () => void; label: string; count?: number; color?: string; disabled?: boolean }) {
  const { locale } = useLocale();
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "am-focus-ring inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[12px] font-semibold am-transition-colors disabled:cursor-not-allowed disabled:opacity-45",
        selected ? "border-[var(--am-blue-700)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] hover:border-[var(--am-blue-700)]",
      )}
    >
      {selected ? <Check className="size-3.5" aria-hidden /> : color ? <span className="size-2 rounded-full" style={{ background: color }} aria-hidden /> : null}
      {label}
      {count != null ? (
        <span className={cn("rounded-full px-1.5 text-[10.5px] font-bold tabular-nums", selected ? "bg-white/70" : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]")}>
          {formatCount(count, locale)}
        </span>
      ) : null}
    </button>
  );
}

/* ─────────────────────────── Item picker ─────────────────────────── */

interface PickRow {
  itemId: string;
  code: string;
  name: string;
  partNumber: string;
  price: number;
  currency: PricingCurrency;
  flagged: boolean;
}

function ItemPicker({ rows, selected, onChange, label }: { rows: PickRow[]; selected: string[]; onChange: (ids: string[]) => void; label: string }) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? rows.filter((r) => `${r.code} ${r.name} ${r.partNumber}`.toLowerCase().includes(q)) : rows;
  const set = new Set(selected);
  const toggle = (id: string) => onChange(set.has(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  return (
    <div className="overflow-hidden rounded-[10px] border border-[var(--am-border-default)]">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-2">
        <div className="relative min-w-0 flex-1 basis-[12rem]">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tbx(locale, "bpx.f.pickSearch")}
            aria-label={`${label} — ${tbx(locale, "bpx.f.pickSearch")}`}
            className={cn(inputBase, "h-8 border-[var(--am-border-default)] ps-8 pe-2 text-[12px]")}
          />
        </div>
        <span className="text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
          {formatCount(selected.length, locale)}/{formatCount(rows.length, locale)}
        </span>
        <button
          type="button"
          className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
          disabled={shown.length === 0}
          onClick={() => onChange([...new Set([...selected, ...shown.map((r) => r.itemId)])])}
        >
          {tbx(locale, "bpx.f.selectAll")}
        </button>
        <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={selected.length === 0} onClick={() => onChange([])}>
          {tbx(locale, "bpx.f.clear")}
        </button>
      </div>
      {shown.length === 0 ? (
        <p className="px-3 py-6 text-center text-[12px] text-[var(--am-text-secondary)]">{tbx(locale, "bpx.f.noMatch")}</p>
      ) : (
        <ul className="max-h-[260px] divide-y divide-[var(--am-border-default)] overflow-y-auto" role="group" aria-label={label}>
          {shown.map((r) => {
            const checked = set.has(r.itemId);
            return (
              <li key={r.itemId}>
                <label
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 px-3 py-2 am-transition-colors hover:bg-[var(--am-surface-page)]",
                    checked && "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]",
                  )}
                >
                  <input type="checkbox" checked={checked} onChange={() => toggle(r.itemId)} className="size-4 shrink-0 accent-[var(--am-blue-700)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                      {r.code}
                    </span>
                    <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                      {r.name || "—"}
                      {r.partNumber ? <span dir="ltr"> · {r.partNumber}</span> : null}
                    </span>
                  </span>
                  {r.flagged ? <ShieldCheck className="size-3.5 shrink-0 text-[var(--am-navy-800)]" aria-label={reasonLabel(locale, "flagged")} /> : null}
                  <span className="shrink-0 text-[12px] font-semibold tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                    {formatUnitPrice(r.price, r.currency, locale)}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ─────────────────────────── Summary aside ─────────────────────────── */

function ImpactSummary({
  list,
  config,
  preview,
  valid,
  className,
}: {
  list: PriceList | undefined;
  config: BulkJobConfig;
  preview: ReturnType<typeof computeBulkPreview> | null;
  valid: boolean;
  className?: string;
}) {
  const { locale } = useLocale();
  const stats = preview ? bulkJobStats({ previewLines: preview.lines, excludedLines: preview.excluded }) : null;
  const Icon = SCOPE_ICONS[config.scope.kind];
  const DirIcon = config.direction === "lower" ? ArrowDownRight : ArrowUpRight;
  return (
    <aside className={cn("flex flex-col gap-3", className)}>
      <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)]">{tbx(locale, "bpx.f.summary")}</p>
      <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
        <div className="relative bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))] px-4 py-3 text-white">
          <span className="absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
          <p className="text-[11px] font-semibold text-white/75">{list ? partyName(locale, list.nameEn, list.nameAr) : tbx(locale, "bpx.f.step.list")}</p>
          <p className="font-mono text-[14px] font-bold" dir="ltr">
            {list?.code ?? "—"}
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[15px] font-extrabold tabular-nums" dir="ltr">
            <DirIcon className="size-4" aria-hidden />
            {valid ? changeText(locale, { ...config, currencyFilter: config.currency, currency: list?.currency ?? "EGP" }) : "—"}
          </p>
        </div>
        <div className="flex items-start gap-2 border-b border-[var(--am-border-default)] px-4 py-2.5">
          <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-white" style={{ background: SCOPE_COLORS[config.scope.kind] }} aria-hidden>
            <Icon className="size-3.5" />
          </span>
          <span className="line-clamp-3 text-[12px] font-semibold text-[var(--am-text-primary)]">
            {scopeIsComplete(config.scope) ? scopeText(locale, config.scope) : scopeKindLabel(locale, config.scope.kind)}
          </span>
        </div>
        <dl className="grid grid-cols-3 border-b border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-center">
          {[
            { k: "bpx.f.preview.lines" as const, v: stats?.lines, tone: "text-[var(--am-blue-700)]" },
            { k: "bpx.d.kpi.inScope" as const, v: preview?.inScopeCount, tone: "text-[var(--am-text-primary)]" },
            { k: "bpx.f.preview.excluded" as const, v: stats?.excluded, tone: "text-[var(--am-warning-600)]" },
          ].map((c, i) => (
            <div key={c.k} className={cn("px-1.5 py-2.5", i < 2 && "border-e border-[var(--am-border-default)]")}>
              <dt className="truncate text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tbx(locale, c.k)}</dt>
              <dd className={cn("text-[15px] font-extrabold tabular-nums", c.tone)}>{c.v != null ? formatCount(c.v, locale) : "—"}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-2 px-4 py-3">
          {stats && stats.totals.length > 0 ? (
            stats.totals.map((t) => (
              <div key={t.currency} className="text-[12px]">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-[var(--am-text-secondary)]">{tbx(locale, "bpx.d.kpi.delta")}</span>
                  <span className={cn("font-extrabold tabular-nums", t.delta >= 0 ? "text-[var(--am-blue-700)]" : "text-[var(--am-warning-600)]")} dir="ltr">
                    {formatSignedMoney(t.delta, t.currency, locale)}
                  </span>
                </p>
                <p className="flex justify-between gap-2 text-[11px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                  <span>{formatUnitPrice(t.oldTotal, t.currency, locale)}</span>
                  <span aria-hidden>→</span>
                  <span className="font-semibold text-[var(--am-text-primary)]">{formatUnitPrice(t.newTotal, t.currency, locale)}</span>
                </p>
              </div>
            ))
          ) : (
            <p className="text-[11.5px] text-[var(--am-text-muted)]">{tbx(locale, "bpx.f.preview.empty")}</p>
          )}
          {stats && stats.excluded > 0 ? (
            <ul className="flex flex-col gap-1 border-t border-[var(--am-border-default)] pt-2">
              {EXCLUDE_REASONS.filter((r) => stats.excludedByReason[r] > 0).map((r) => (
                <li key={r} className="flex items-center gap-2 text-[11px]">
                  <span className="size-1.5 shrink-0 rounded-full" style={{ background: REASON_COLORS[r] }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-[var(--am-text-secondary)]">{reasonLabel(locale, r)}</span>
                  <span className="font-bold tabular-nums text-[var(--am-text-primary)]">{formatCount(stats.excludedByReason[r], locale)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </aside>
  );
}

/* ─────────────────────────── Dialog ─────────────────────────── */

interface BulkUpdateFormDialogProps {
  open: boolean;
  editing: BulkPriceUpdateJobRecord | null;
  onClose: () => void;
  onSaved: (job: BulkPriceUpdateJobRecord, mode: "create" | "update") => void;
}

export function BulkUpdateFormDialog(props: BulkUpdateFormDialogProps) {
  if (!props.open) return null;
  return <BulkUpdateFormSession key={props.editing?.id ?? "create"} {...props} />;
}

function freshConfig(lists: readonly PriceList[]): BulkJobConfig {
  const first = lists.find((l) => l.status === "active" && l.items.length > 0) ?? lists.find((l) => l.items.length > 0);
  return {
    priceListId: first?.id ?? "",
    mode: "percent",
    direction: "raise",
    magnitude: 5,
    currency: "all",
    rounding: "none",
    scope: { ...EMPTY_SCOPE },
    exclusions: { itemIds: [], honorItemFlag: true, skipInactive: true },
    reason: "",
  };
}

function parseMagnitude(text: string): number {
  const n = Number(text.replace(",", ".").trim());
  return Number.isFinite(n) ? n : NaN;
}

function errorText(locale: Locale, err: unknown): string {
  const code = err instanceof BulkPriceUpdateError ? err.code : "";
  if (code === "incomplete-scope") return tbx(locale, "bpx.f.scopeRequired");
  if (code === "invalid-value") return tbx(locale, "bpx.f.valueRequired");
  if (code === "list-not-found") return tbx(locale, "bpx.f.listRequired");
  return tbx(locale, "bpx.f.saveError");
}

function BulkUpdateFormSession({ editing, onClose, onSaved }: BulkUpdateFormDialogProps) {
  const { locale } = useLocale();
  const lists = usePriceLists();
  const itemList = useItems();
  const persona = useDemoPersona();
  const canSeeCost = canViewCostClass("item_cost", persona);
  const bodyRef = useRef<HTMLDivElement>(null);
  const isEdit = Boolean(editing);

  const [initial] = useState<BulkJobConfig>(() => (editing ? jobToConfig(editing) : freshConfig(lists)));
  const [config, setConfig] = useState<BulkJobConfig>(initial);
  const [magText, setMagText] = useState(() => String(initial.magnitude));
  const [step, setStep] = useState<Step>(0);
  const [showErrors, setShowErrors] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const itemsById = useMemo(() => new Map(itemList.map((i) => [i.id, i] as const)), [itemList]);
  const list = lists.find((l) => l.id === config.priceListId);
  const magnitude = parseMagnitude(magText);

  const valueError =
    !Number.isFinite(magnitude) || magnitude <= 0
      ? tbx(locale, "bpx.f.valueRequired")
      : config.mode === "percent" && config.direction === "lower" && magnitude >= 100
        ? tbx(locale, "bpx.f.lowerMax")
        : "";
  const stepValid: Record<Step, boolean> = {
    0: Boolean(list),
    1: scopeIsComplete(config.scope),
    2: !valueError,
    3: true,
    4: true,
  };
  const configValid = stepValid[0] && stepValid[1] && stepValid[2];

  const lineRows: PickRow[] = useMemo(() => {
    if (!list) return [];
    return list.items.map((row) => {
      const item = itemsById.get(row.itemId);
      return {
        itemId: row.itemId,
        code: item?.itemCode ?? row.itemId,
        name: item ? partyName(locale, item.nameEn, item.nameAr) : "",
        partNumber: item?.partNumber ?? "",
        price: row.price,
        currency: row.currency,
        flagged: Boolean(item?.excludeFromFxReprice),
      };
    });
  }, [list, itemsById, locale]);
  const scopedRows = lineRows.filter((r) => inScope(itemsById.get(r.itemId), r.itemId, config.scope));
  const flaggedInScope = scopedRows.filter((r) => r.flagged).length;
  const scopedIds = new Set(scopedRows.map((r) => r.itemId));
  // Manual exclusions only make sense inside the current scope.
  const effective: BulkJobConfig = {
    ...config,
    magnitude,
    exclusions: { ...config.exclusions, itemIds: config.exclusions.itemIds.filter((id) => scopedIds.has(id)) },
  };
  const preview = list && configValid ? computeBulkPreview(list, itemsById, effective) : null;
  const inScopeCount = list && stepValid[1] ? scopedRows.length : null;

  const facets = useMemo(() => {
    const categories = new Map<ItemCategoryId, number>();
    const types = new Map<ItemTypeId, number>();
    const brands = new Map<string, number>();
    for (const row of list?.items ?? []) {
      const item = itemsById.get(row.itemId);
      if (!item) continue;
      categories.set(item.mainCategory, (categories.get(item.mainCategory) ?? 0) + 1);
      types.set(item.itemType, (types.get(item.itemType) ?? 0) + 1);
      const brand = item.manufacturer?.trim();
      if (brand) brands.set(brand, (brands.get(brand) ?? 0) + 1);
    }
    const sort = <K,>(m: Map<K, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]);
    return { categories: sort(categories), types: sort(types), brands: sort(brands) };
  }, [list, itemsById]);

  const dirty = JSON.stringify(effective) !== JSON.stringify(initial);

  function patch(next: Partial<BulkJobConfig>) {
    setConfirmDiscard(false);
    setSaveError("");
    setConfig((c) => ({ ...c, ...next }));
  }
  function patchScope(next: Partial<BulkJobConfig["scope"]>) {
    patch({ scope: { ...config.scope, ...next } });
  }
  function toggleIn<T extends string>(arr: T[], v: T): T[] {
    return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
  }

  function goTo(next: Step) {
    if (next > step) {
      for (let s = step; s < next; s += 1) {
        if (!stepValid[s as Step]) {
          setStep(s as Step);
          setShowErrors(true);
          return;
        }
      }
    }
    setShowErrors(false);
    setStep(next);
    bodyRef.current?.scrollIntoView({ block: "start" });
  }

  function requestClose(): boolean {
    if (submitting) return false;
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    return true;
  }

  function save() {
    if (submitting) return;
    for (const s of [0, 1, 2] as Step[]) {
      if (!stepValid[s]) {
        setStep(s);
        setShowErrors(true);
        return;
      }
    }
    if (!preview || preview.lines.length === 0) {
      setSaveError(tbx(locale, "bpx.f.noLinesError"));
      return;
    }
    if (isEdit && !dirty) {
      setSaveError(tbx(locale, "bpx.f.noChanges"));
      return;
    }
    setSubmitting(true);
    try {
      if (editing) {
        onSaved(updateBulkPriceUpdateJob(editing.id, effective), "update");
      } else {
        onSaved(createBulkPriceUpdateJob(effective), "create");
      }
      onClose();
    } catch (err) {
      setSaveError(errorText(locale, err));
    } finally {
      setSubmitting(false);
    }
  }

  const examplePrice = 100;
  const exampleNew = Number.isFinite(magnitude) && magnitude > 0 ? computeNewPrice(examplePrice, effective) : null;
  const exampleCurrency: PricingCurrency = config.currency === "all" ? (list?.currency ?? "EGP") : config.currency;

  /* ── Steps ── */

  const listStep = (
    <SectionCard step={0} title={tbx(locale, "bpx.f.step.list")} icon={FileSpreadsheet}>
      {lists.length === 0 ? (
        <p className="rounded-[10px] bg-[var(--am-surface-page)] px-3 py-6 text-center text-[12.5px] text-[var(--am-text-secondary)]">{tbx(locale, "bpx.f.noLists")}</p>
      ) : (
        <Field label={tbx(locale, "bpx.f.step.list")} required error={showErrors && !stepValid[0] ? tbx(locale, "bpx.f.listRequired") : undefined}>
          <div role="radiogroup" aria-label={tbx(locale, "bpx.f.step.list")} className="grid gap-2 sm:grid-cols-2">
            {lists.map((l) => {
              const selected = l.id === config.priceListId;
              return (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={l.items.length === 0}
                  onClick={() =>
                    patch({
                      priceListId: l.id,
                      scope: { ...EMPTY_SCOPE, kind: config.scope.kind === "items" ? "all" : config.scope.kind },
                      exclusions: { ...config.exclusions, itemIds: [] },
                      currency: config.mode === "absolute" ? l.currency : config.currency,
                    })
                  }
                  className={cn(
                    "am-focus-ring relative flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                    selected ? cardSelected : cardIdle,
                  )}
                >
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--am-navy-900)] text-[10.5px] font-extrabold text-white" aria-hidden>
                    {l.currency}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                      {l.code}
                    </span>
                    <span className="block truncate text-[11.5px] text-[var(--am-text-secondary)]">{partyName(locale, l.nameEn, l.nameAr)}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-[var(--am-text-muted)]">
                      {tbx(locale, "bpx.f.listLines", { n: formatCount(l.items.length, locale) })}
                      {l.status !== "active" ? (
                        <span className="rounded-full bg-[var(--am-surface-page)] px-1.5 font-bold text-[var(--am-text-secondary)]">{tbx(locale, "bpx.f.inactive")}</span>
                      ) : null}
                    </span>
                  </span>
                  {selected ? (
                    <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-700)] text-white" aria-hidden>
                      <Check className="size-3" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </Field>
      )}
    </SectionCard>
  );

  const scopeStep = (
    <SectionCard
      step={1}
      title={tbx(locale, "bpx.f.step.scope")}
      icon={Target}
      action={
        inScopeCount != null ? (
          <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
            {tbx(locale, "bpx.f.inScope", { n: formatCount(inScopeCount, locale) })}
          </span>
        ) : null
      }
    >
      <Field label={tbx(locale, "bpx.f.scopeKind")} required>
        <div role="radiogroup" aria-label={tbx(locale, "bpx.f.scopeKind")} className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {SCOPE_KINDS.map((k) => {
            const Icon = SCOPE_ICONS[k];
            const selected = config.scope.kind === k;
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => patchScope({ kind: k })}
                className={cn(
                  "am-focus-ring relative flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-[10px] border px-2 py-2.5 text-center am-transition-colors",
                  selected ? cardSelected : cardIdle,
                )}
              >
                {selected ? (
                  <span className="absolute end-1.5 top-1.5 inline-flex size-4 items-center justify-center rounded-full bg-[var(--am-blue-700)] text-white" aria-hidden>
                    <Check className="size-3" />
                  </span>
                ) : null}
                <Icon className={cn("size-6", selected ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-secondary)]")} aria-hidden />
                <span className="text-[12px] font-bold leading-tight text-[var(--am-text-primary)]">{scopeKindLabel(locale, k)}</span>
                <span className="line-clamp-2 text-[10.5px] leading-tight text-[var(--am-text-muted)]">{tbx(locale, `bpx.f.scopeHint.${k}` as BulkPriceUpdatesHubKey)}</span>
              </button>
            );
          })}
        </div>
      </Field>

      {config.scope.kind !== "all" ? (
        <Field
          label={scopeKindLabel(locale, config.scope.kind)}
          required
          error={showErrors && !stepValid[1] ? tbx(locale, "bpx.f.scopeRequired") : undefined}
        >
          {config.scope.kind === "category" ? (
            <div className="flex flex-wrap gap-1.5">
              {facets.categories.map(([id, n]) => (
                <Chip
                  key={id}
                  label={categoryLabel(locale, id)}
                  count={n}
                  selected={config.scope.categories.includes(id)}
                  onClick={() => patchScope({ categories: toggleIn(config.scope.categories, id) })}
                />
              ))}
            </div>
          ) : config.scope.kind === "item_type" ? (
            <div className="flex flex-wrap gap-1.5">
              {facets.types.map(([id, n]) => (
                <Chip
                  key={id}
                  label={itemTypeLabel(locale, id)}
                  count={n}
                  selected={config.scope.itemTypes.includes(id)}
                  onClick={() => patchScope({ itemTypes: toggleIn(config.scope.itemTypes, id) })}
                />
              ))}
            </div>
          ) : config.scope.kind === "brand" ? (
            facets.brands.length === 0 ? (
              <p className="rounded-[10px] bg-[var(--am-surface-page)] px-3 py-4 text-center text-[12px] text-[var(--am-text-secondary)]">{tbx(locale, "bpx.f.noBrand")}</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {facets.brands.map(([b, n]) => (
                  <Chip key={b} label={b} count={n} selected={config.scope.brands.includes(b)} onClick={() => patchScope({ brands: toggleIn(config.scope.brands, b) })} />
                ))}
              </div>
            )
          ) : (
            <ItemPicker rows={lineRows} selected={config.scope.itemIds} onChange={(ids) => patchScope({ itemIds: ids })} label={scopeKindLabel(locale, "items")} />
          )}
        </Field>
      ) : null}
    </SectionCard>
  );

  const changeStep = (
    <SectionCard step={2} title={tbx(locale, "bpx.f.step.change")} icon={SlidersHorizontal}>
      <Field label={tbx(locale, "bpx.f.direction")} required>
        <div role="radiogroup" aria-label={tbx(locale, "bpx.f.direction")} className="grid gap-2 sm:grid-cols-2">
          {(["raise", "lower"] as const).map((d) => {
            const selected = config.direction === d;
            const Icon = d === "raise" ? ArrowUpRight : ArrowDownRight;
            return (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => patch({ direction: d })}
                className={cn("am-focus-ring flex items-center gap-2.5 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors", selected ? cardSelected : cardIdle)}
              >
                <span
                  className={cn(
                    "inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]",
                    d === "raise" ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" : "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
                  )}
                  aria-hidden
                >
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[12.5px] font-bold text-[var(--am-text-primary)]">{tbx(locale, `bpx.dir.${d}`)}</span>
                  <span className="block text-[11px] text-[var(--am-text-muted)]">{tbx(locale, d === "raise" ? "bpx.f.raiseHint" : "bpx.f.lowerHint")}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Field>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label={tbx(locale, "bpx.f.mode")} required>
          <SegmentedTabs
            value={config.mode}
            label={tbx(locale, "bpx.f.mode")}
            onChange={(m) => patch({ mode: m, currency: m === "absolute" && config.currency === "all" ? (list?.currency ?? "EGP") : config.currency })}
            options={[
              { id: "percent", label: tbx(locale, "bpx.f.mode.percent") },
              { id: "absolute", label: tbx(locale, "bpx.f.mode.absolute") },
            ]}
          />
        </Field>
        <Field label={tbx(locale, "bpx.f.currency")} hint={config.mode === "absolute" ? tbx(locale, "bpx.f.currencyHint") : undefined}>
          <SegmentedTabs<PricingCurrency | "all">
            value={config.currency}
            label={tbx(locale, "bpx.f.currency")}
            onChange={(c) => patch({ currency: c })}
            options={[
              ...(config.mode === "percent" ? [{ id: "all" as const, label: tbx(locale, "bpx.f.currencyAll") }] : []),
              { id: "USD" as const, label: "USD" },
              { id: "EGP" as const, label: "EGP" },
            ]}
          />
        </Field>
        <Field
          label={tbx(locale, config.mode === "percent" ? "bpx.f.percent" : "bpx.f.amount")}
          required
          error={showErrors || magText.trim() !== String(initial.magnitude) ? valueError || undefined : undefined}
        >
          <div className="relative">
            <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[14px] font-extrabold text-[var(--am-text-muted)]" aria-hidden>
              {config.direction === "lower" ? "−" : "+"}
            </span>
            <input
              inputMode="decimal"
              dir="ltr"
              aria-label={tbx(locale, config.mode === "percent" ? "bpx.f.percent" : "bpx.f.amount")}
              aria-invalid={Boolean(valueError) || undefined}
              value={magText}
              onChange={(e) => {
                setConfirmDiscard(false);
                setSaveError("");
                setMagText(e.target.value.replace(/[^\d.,]/g, ""));
              }}
              className={cn(
                inputBase,
                "h-10 ps-8 pe-14 text-[15px] font-bold tabular-nums",
                valueError && showErrors ? "border-[var(--am-danger-600)]" : "border-[var(--am-border-default)]",
              )}
            />
            <span className="pointer-events-none absolute end-3 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 text-[12px] font-bold text-[var(--am-text-muted)]">
              {config.mode === "percent" ? <Percent className="size-3.5" aria-hidden /> : exampleCurrency}
            </span>
          </div>
        </Field>
        <Field label={tbx(locale, "bpx.f.rounding")}>
          <select
            value={config.rounding}
            aria-label={tbx(locale, "bpx.f.rounding")}
            onChange={(e) => patch({ rounding: e.target.value as BulkJobConfig["rounding"] })}
            className={cn(inputBase, "h-10 border-[var(--am-border-default)] px-3")}
          >
            {BULK_ROUNDINGS.map((r) => (
              <option key={r} value={r}>
                {roundingLabel(locale, r)}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2 text-[12px]">
        <span className="font-semibold text-[var(--am-text-secondary)]">{tbx(locale, "bpx.f.example")}</span>
        <span className="inline-flex items-center gap-2 font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
          {formatUnitPrice(examplePrice, exampleCurrency, locale)}
          <ArrowRight className="size-3.5 text-[var(--am-text-muted)]" aria-hidden />
          <span className="text-[var(--am-blue-700)]">{exampleNew != null ? formatUnitPrice(exampleNew, exampleCurrency, locale) : "—"}</span>
        </span>
        {exampleNew != null ? <PctBadge pct={linePct({ previousPrice: examplePrice, newPrice: exampleNew })} /> : null}
      </div>

      <Field
        label={tbx(locale, "bpx.f.reason")}
        hint={tbx(locale, "bpx.f.reasonHint")}
        trailing={
          <span className={cn("text-[10.5px] font-semibold tabular-nums", config.reason.length > REASON_MAX ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]")} dir="ltr">
            {config.reason.length}/{REASON_MAX}
          </span>
        }
      >
        <div className="relative">
          <NotebookPen className="pointer-events-none absolute start-3 top-3 size-4 text-[var(--am-text-muted)]" aria-hidden />
          <textarea
            rows={2}
            maxLength={REASON_MAX}
            aria-label={tbx(locale, "bpx.f.reason")}
            value={config.reason}
            onChange={(e) => patch({ reason: e.target.value })}
            placeholder={tbx(locale, "bpx.f.reasonPh")}
            className={cn(inputBase, "min-h-[64px] resize-y border-[var(--am-border-default)] py-2.5 ps-9 pe-3")}
          />
        </div>
      </Field>
    </SectionCard>
  );

  const exclusionsStep = (
    <SectionCard step={3} title={tbx(locale, "bpx.f.step.exclusions")} icon={ShieldCheck}>
      <div className="grid gap-2 sm:grid-cols-2">
        <Switch
          checked={config.exclusions.honorItemFlag}
          onChange={(v) => patch({ exclusions: { ...config.exclusions, honorItemFlag: v } })}
          label={tbx(locale, "bpx.f.honorFlag")}
          hint={tbx(locale, "bpx.f.honorFlagHint")}
          meta={
            flaggedInScope > 0 ? (
              <span className="shrink-0 rounded-full bg-[var(--am-surface-page)] px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums text-[var(--am-navy-800)]" title={tbx(locale, "bpx.f.flaggedCount", { n: flaggedInScope })}>
                {formatCount(flaggedInScope, locale)}
              </span>
            ) : null
          }
        />
        <Switch
          checked={config.exclusions.skipInactive}
          onChange={(v) => patch({ exclusions: { ...config.exclusions, skipInactive: v } })}
          label={tbx(locale, "bpx.f.skipInactive")}
          hint={tbx(locale, "bpx.f.skipInactiveHint")}
        />
      </div>
      <Field
        label={tbx(locale, "bpx.f.manual")}
        trailing={
          config.exclusions.itemIds.length > 0 ? (
            <span className="text-[11px] font-bold text-[var(--am-warning-600)]">{tbx(locale, "bpx.f.manualCount", { n: formatCount(config.exclusions.itemIds.length, locale) })}</span>
          ) : null
        }
      >
        <ItemPicker
          rows={scopedRows}
          selected={config.exclusions.itemIds.filter((id) => scopedRows.some((r) => r.itemId === id))}
          onChange={(ids) => patch({ exclusions: { ...config.exclusions, itemIds: ids } })}
          label={tbx(locale, "bpx.f.manual")}
        />
      </Field>
    </SectionCard>
  );

  const previewStep = (
    <SectionCard
      step={4}
      title={tbx(locale, "bpx.f.step.preview")}
      icon={Eye}
      action={
        preview ? (
          <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
            {formatCount(preview.lines.length, locale)} {tbx(locale, "bpx.lines")}
          </span>
        ) : null
      }
    >
      {!preview || preview.lines.length === 0 ? (
        <p className="flex flex-col items-center gap-2 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-8 text-center text-[12.5px] font-medium text-[var(--am-text-secondary)]">
          <Ban className="size-5 text-[var(--am-text-muted)]" aria-hidden />
          {tbx(locale, "bpx.f.preview.empty")}
        </p>
      ) : (
        <div className="overflow-hidden rounded-[10px] border border-[var(--am-border-default)]">
          <div className="max-h-[340px] overflow-auto">
            <table className="am-table w-full min-w-[560px] text-[12.5px]">
              <thead className={cn(THEAD, "sticky top-0 z-[1]")}>
                <tr>
                  <th className={TH}>{tbx(locale, "bpx.l.item")}</th>
                  <th className={cn(TH, "text-end")}>{tbx(locale, "bpx.l.old")}</th>
                  <th className={cn(TH, "text-end")}>{tbx(locale, "bpx.l.new")}</th>
                  <th className={TH}>{tbx(locale, "bpx.l.pct")}</th>
                  {canSeeCost ? <th className={cn(TH, "text-end")}>{tbx(locale, "bpx.l.margin")}</th> : null}
                </tr>
              </thead>
              <tbody>
                {preview.lines.slice(0, PREVIEW_LIMIT).map((l) => {
                  const item = itemsById.get(l.itemId);
                  const margin = canSeeCost ? marginOf(item, l.newPrice, l.currency) : null;
                  return (
                    <tr key={l.itemId} className="border-t border-[var(--am-border-default)]">
                      <td className="px-3 py-2">
                        <span className="block truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
                          {l.itemCode}
                        </span>
                        <span className="block max-w-[220px] truncate text-[11px] text-[var(--am-text-muted)]">{item ? partyName(locale, item.nameEn, item.nameAr) : "—"}</span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                        {formatUnitPrice(l.previousPrice, l.currency, locale)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {formatUnitPrice(l.newPrice, l.currency, locale)}
                      </td>
                      <td className="px-3 py-2">
                        <PctBadge pct={linePct(l)} />
                      </td>
                      {canSeeCost ? (
                        <td className="whitespace-nowrap px-3 py-2 text-end">
                          <MarginCell margin={margin} />
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {preview.lines.length > PREVIEW_LIMIT ? (
            <p className="border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-1.5 text-center text-[11px] font-semibold text-[var(--am-text-muted)]">
              {tbx(locale, "bpx.f.preview.more", { n: formatCount(preview.lines.length - PREVIEW_LIMIT, locale) })}
            </p>
          ) : null}
        </div>
      )}
      {preview && preview.excluded.length > 0 ? (
        <details className="rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2 text-[12px]">
          <summary className="cursor-pointer font-bold text-[var(--am-text-primary)]">
            {tbx(locale, "bpx.f.preview.excluded")} · <span className="tabular-nums">{formatCount(preview.excluded.length, locale)}</span>
          </summary>
          <ul className="mt-2 flex max-h-[180px] flex-col gap-1 overflow-y-auto">
            {preview.excluded.map((e) => (
              <li key={e.itemId} className="flex items-center gap-2">
                <span className="size-1.5 shrink-0 rounded-full" style={{ background: REASON_COLORS[e.reason] }} aria-hidden />
                <span className="w-28 shrink-0 truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
                  {e.itemCode}
                </span>
                <span className="min-w-0 flex-1 truncate text-[var(--am-text-secondary)]">{reasonLabel(locale, e.reason)}</span>
                <span className="shrink-0 tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                  {formatUnitPrice(e.price, e.currency, locale)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </SectionCard>
  );

  const panels = [listStep, scopeStep, changeStep, exclusionsStep, previewStep];

  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {tbx(locale, "bpx.f.discardTitle")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDiscard(false)}>
          {tbx(locale, "bpx.f.keepEditing")}
        </button>
        <button type="button" className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95" onClick={onClose}>
          {tbx(locale, "bpx.f.discard")}
        </button>
      </div>
    </div>
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => requestClose() && onClose()}>
        <X className="size-4" aria-hidden />
        {tbx(locale, "bpx.f.cancel")}
      </button>
      <div className="flex flex-wrap justify-end gap-2">
        {step > 0 ? (
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => goTo((step - 1) as Step)}>
            <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
            {tbx(locale, "bpx.f.back")}
          </button>
        ) : null}
        {step < 4 ? (
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => goTo((step + 1) as Step)} disabled={lists.length === 0}>
            {tbx(locale, "bpx.f.next")}
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
          </button>
        ) : (
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={save} disabled={submitting || !preview || preview.lines.length === 0}>
            <Check className="size-4" aria-hidden />
            {tbx(locale, isEdit ? "bpx.f.saveChanges" : "bpx.f.save")}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <ModalDialog
      open
      onClose={onClose}
      onRequestClose={requestClose}
      size="2xl"
      variant="brand"
      icon={isEdit ? <Pencil className="size-[18px]" aria-hidden /> : <Layers className="size-5" aria-hidden />}
      title={tbx(locale, isEdit ? "bpx.f.title.edit" : "bpx.f.title.create")}
      subtitle={
        editing ? (
          <span>
            <span dir="ltr" className="font-bold text-white">
              {editing.id}
            </span>
            {" · "}
            {tbx(locale, "bpx.f.subtitle")}
          </span>
        ) : (
          tbx(locale, "bpx.f.subtitle")
        )
      }
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={footer}
    >
      <div ref={bodyRef} className="flex flex-col gap-3.5">
        <ol className="grid grid-cols-5 gap-1 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1" aria-label={tbx(locale, "bpx.f.title.create")}>
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const active = i === step;
            const done = i < step && stepValid[i as Step];
            return (
              <li key={s.key} className="min-w-0">
                <button
                  type="button"
                  aria-current={active ? "step" : undefined}
                  onClick={() => goTo(i as Step)}
                  className={cn(
                    "am-focus-ring flex w-full min-w-0 flex-col items-center gap-1 rounded-[9px] px-1 py-1.5 text-center am-transition-colors sm:flex-row sm:justify-center sm:gap-1.5 sm:px-2",
                    active
                      ? "bg-[linear-gradient(90deg,var(--am-navy-900),var(--am-navy-800))] text-white shadow-[0_2px_6px_rgba(6,26,58,0.25)]"
                      : "text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)]",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[10.5px] font-extrabold tabular-nums",
                      active ? "bg-white/20" : done ? "bg-[var(--am-success-600)] text-white" : "bg-[var(--am-surface-page)]",
                    )}
                    aria-hidden
                  >
                    {done ? <Check className="size-3" /> : <Icon className="size-3" />}
                  </span>
                  <span className="max-w-full truncate text-[10.5px] font-bold sm:text-[12px]">{tbx(locale, s.key)}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {saveError ? (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]"
          >
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {saveError}
          </p>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16.5rem]">
          <div className="min-w-0">{panels[step]}</div>
          <ImpactSummary list={list} config={effective} preview={preview} valid={configValid} className="lg:sticky lg:top-0 lg:self-start" />
        </div>
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Margin (cost-gated) ─────────────────────────── */

export function marginOf(item: CatalogItem | undefined, price: number, currency: PricingCurrency): number | null {
  if (!item || price <= 0) return null;
  const cost = currency === "USD" ? item.costUsd : item.costEgp;
  if (cost == null || !Number.isFinite(cost) || cost <= 0) return null;
  return ((price - cost) / price) * 100;
}

export function MarginCell({ margin }: { margin: number | null }) {
  const { locale } = useLocale();
  if (margin == null) return <span className="text-[var(--am-text-muted)]">—</span>;
  const below = margin < 0;
  return (
    <span className={cn("inline-flex items-center gap-1 text-[12px] font-bold tabular-nums", below ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-primary)]")} dir="ltr">
      {below ? <CircleAlert className="size-3.5" aria-label={tbx(locale, "bpx.l.belowCost")} /> : null}
      {numberFormat(locale === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 1, numberingSystem: "latn" }).format(margin)}%
    </span>
  );
}
