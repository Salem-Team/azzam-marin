"use client";

"use no memo";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpDown,
  Boxes,
  Check,
  CircleAlert,
  NotebookPen,
  Plus,
  Route,
  Trash2,
  Warehouse,
} from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { EntitySelect } from "@/components/forms/entity-select";
import { warehouseName } from "@/components/warehouses/warehouses-shared";
import { tst } from "@/i18n/stock-transfers-hub";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import { StockError, transferStockBatch, useWarehouseStock } from "@/lib/inventory-stock-store";
import { useItems } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
type LineDraft = { key: string; itemId: string; qty: string };

function newLine(): LineDraft {
  return { key: `ln-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, itemId: "", qty: "" };
}

const inputBase =
  "am-focus-ring w-full rounded-[10px] border bg-[var(--am-surface-raised)] text-[13px] text-[var(--am-text-primary)] am-transition-colors placeholder:text-[var(--am-text-muted)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]";

function invalidClass(invalid?: boolean) {
  return invalid
    ? "border-[var(--am-danger-600)] bg-[color-mix(in_srgb,var(--am-danger-600)_4%,var(--am-surface-raised))]"
    : "border-[var(--am-border-default)]";
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <span role="alert" className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--am-danger-600)]">
      <CircleAlert className="size-3.5 shrink-0" aria-hidden />
      {message}
    </span>
  );
}

function SectionCard({
  step,
  icon: Icon,
  title,
  action,
  children,
  bodyClassName,
}: {
  step: number;
  icon: IconType;
  title: string;
  action?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  const { locale } = useLocale();
  return (
    <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[0_1px_4px_rgba(8,60,130,0.05)]">
      <header className="flex items-center gap-2.5 border-b border-[var(--am-border-default)] px-4 py-2.5">
        <span className="inline-flex size-7 items-center justify-center rounded-[8px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <Icon className="size-4" aria-hidden />
        </span>
        <h3 className="flex-1 text-[13px] font-bold text-[var(--am-text-primary)]">{title}</h3>
        {action}
        <span className="text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)]">{formatCount(step, locale)}/3</span>
      </header>
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export interface TransferFormDialogProps {
  open: boolean;
  /** Pre-selected source warehouse (`?from=` deep link from a warehouse record). */
  initialFromId?: string;
  initialToId?: string;
  onClose: () => void;
  onPosted: (documentId: string) => void;
}

export function TransferFormDialog(props: TransferFormDialogProps) {
  if (!props.open) return null;
  return <TransferFormSession key={`${props.initialFromId ?? ""}>${props.initialToId ?? ""}`} {...props} />;
}

function TransferFormSession({ initialFromId, initialToId, onClose, onPosted }: TransferFormDialogProps) {
  const { locale } = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const warehouses = useWarehouses();
  const items = useItems();
  const balances = useWarehouseStock();
  const operationId = useRef<string | null>(null);

  const activeWarehouses = warehouses.filter((w) => w.status === "active");
  const isActive = (id: string) => activeWarehouses.some((w) => w.id === id);
  const [fromId, setFromId] = useState(() => (initialFromId && warehouses.some((w) => w.id === initialFromId) ? initialFromId : ""));
  const [toId, setToId] = useState(() => initialToId ?? "");
  const [lines, setLines] = useState<LineDraft[]>(() => [newLine()]);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const qtyAt = (warehouseId: string, itemId: string) =>
    balances.find((b) => b.warehouseId === warehouseId && b.itemId === itemId)?.qty ?? 0;
  const itemById = new Map(items.map((i) => [i.id, i] as const));
  const whById = new Map(warehouses.map((w) => [w.id, w] as const));

  const warehouseOptions = activeWarehouses.map((w) => ({
    id: w.id,
    label: warehouseName(w, locale),
    secondary: w.code,
    keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
  }));

  /** Items offered: in stock at the source (or every active item until a source is chosen). */
  function itemOptions(currentItemId: string) {
    return items
      .filter((i) => i.status === "active")
      .filter((i) => !fromId || qtyAt(fromId, i.id) > 0 || i.id === currentItemId)
      .map((i) => ({
        id: i.id,
        label: locale === "ar" ? i.nameAr || i.nameEn : i.nameEn || i.nameAr,
        secondary: fromId ? `${i.itemCode} · ${formatCount(qtyAt(fromId, i.id), locale)} ${i.unitOfMeasure}` : i.itemCode,
        keywords: `${i.itemCode} ${i.nameEn} ${i.nameAr} ${i.barcode ?? ""} ${i.partNumber ?? ""}`,
      }));
  }

  /* ── validation ── */
  const routeErrors: { from?: string; to?: string } = {};
  if (!fromId) routeErrors.from = tst(locale, "stx.f.err.from");
  else if (!isActive(fromId)) routeErrors.from = tst(locale, "stx.f.inactiveFrom");
  if (!toId) routeErrors.to = tst(locale, "stx.f.err.to");
  else if (toId === fromId) routeErrors.to = tst(locale, "stx.f.err.same");
  else if (!isActive(toId)) routeErrors.to = tst(locale, "stx.f.err.inactive");

  const seen = new Map<string, string>();
  const lineErrors = new Map<string, { item?: string; qty?: string }>();
  const parsed = lines.map((l) => {
    const qty = Number(l.qty.replace(",", "."));
    const available = fromId && l.itemId ? qtyAt(fromId, l.itemId) : 0;
    const err: { item?: string; qty?: string } = {};
    if (!l.itemId) err.item = tst(locale, "stx.f.err.item");
    else if (seen.has(l.itemId)) err.item = tst(locale, "stx.f.err.dup");
    else seen.set(l.itemId, l.key);
    if (!l.qty.trim() || !Number.isFinite(qty) || qty <= 0) err.qty = tst(locale, "stx.f.err.qty");
    else if (fromId && l.itemId && qty > available)
      err.qty = tst(locale, "stx.f.err.over").replace("{qty}", formatCount(available, locale));
    if (err.item || err.qty) lineErrors.set(l.key, err);
    return { ...l, qtyNum: Number.isFinite(qty) && qty > 0 ? qty : 0, available };
  });
  const hasErrors = Boolean(routeErrors.from || routeErrors.to) || lineErrors.size > 0;
  const totalUnits = parsed.reduce((s, l) => s + l.qtyNum, 0);
  const filledLines = parsed.filter((l) => l.itemId);
  const dirty = Boolean(reason.trim() || lines.some((l) => l.itemId || l.qty.trim()) || (toId && toId !== (initialToId ?? "")));

  function patchLine(key: string, patch: Partial<LineDraft>) {
    setConfirmDiscard(false);
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function requestClose(): boolean {
    if (submitting) return false;
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    return true;
  }

  function errorMessage(err: unknown): string {
    const code = err instanceof StockError ? err.code : err instanceof Error ? err.message : "";
    if (code === "insufficient-stock") return tst(locale, "stx.f.err.insufficient");
    if (code === "same-warehouse") return tst(locale, "stx.f.err.same");
    if (code === "duplicate-item") return tst(locale, "stx.f.err.dup");
    if (code === "no-lines") return tst(locale, "stx.f.err.lines");
    if (code.includes("inactive")) return tst(locale, "stx.f.err.inactive");
    return tst(locale, "stx.f.err.generic");
  }

  function post() {
    if (submitting) return;
    setSubmitted(true);
    setSaveError("");
    if (hasErrors) {
      window.setTimeout(() => formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(), 0);
      return;
    }
    setSubmitting(true);
    try {
      if (!operationId.current) operationId.current = `ui-batch-${crypto.randomUUID()}`;
      const op = operationId.current;
      transferStockBatch({
        fromWarehouseId: fromId,
        toWarehouseId: toId,
        lines: parsed.map((l) => ({ itemId: l.itemId, qty: l.qtyNum })),
        reason: reason.trim(),
        operationId: op,
      });
      const from = whById.get(fromId);
      const to = whById.get(toId);
      logClientActivity({
        entityType: "stock-transfer",
        entityId: op,
        action: "create",
        summaryEn: `Posted transfer ${from?.code ?? fromId} → ${to?.code ?? toId}: ${parsed.length} line(s), ${totalUnits} unit(s)`,
        summaryAr: `ترحيل تحويل من ${from?.code ?? fromId} إلى ${to?.code ?? toId}: ${parsed.length} بند، ${totalUnits} وحدة`,
      });
      operationId.current = null;
      onPosted(op);
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const from = fromId ? whById.get(fromId) : undefined;
  const to = toId ? whById.get(toId) : undefined;

  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {tst(locale, "stx.f.discardTitle")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDiscard(false)}>
          {tst(locale, "stx.f.keepEditing")}
        </button>
        <button type="button" className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95" onClick={onClose}>
          {tst(locale, "stx.f.discard")}
        </button>
      </div>
    </div>
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)] lg:inline-flex">
        <kbd className="rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--am-text-secondary)]">
          Ctrl
        </kbd>
        +
        <kbd className="rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--am-text-secondary)]">
          Enter
        </kbd>
        {tst(locale, "stx.f.shortcut")}
      </span>
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => requestClose() && onClose()}>
          {tst(locale, "stx.f.cancel")}
        </button>
        <button type="button" className="am-btn am-btn--primary am-focus-ring" disabled={submitting} onClick={post}>
          <Check className="size-4" aria-hidden />
          {tst(locale, "stx.f.post")}
        </button>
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
      icon={<ArrowLeftRight className="size-5" aria-hidden />}
      title={tst(locale, "stx.f.title")}
      subtitle={
        from || to ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="font-bold text-white">{from ? warehouseName(from, locale) : "—"}</span>
            <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
            <span className="font-bold text-white">{to ? warehouseName(to, locale) : "—"}</span>
          </span>
        ) : (
          tst(locale, "stx.f.subtitle")
        )
      }
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={footer}
    >
      <form
        ref={formRef}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          post();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            post();
          }
        }}
        className="grid gap-4 lg:grid-cols-[16.5rem_minmax(0,1fr)]"
      >
        {/* Live summary */}
        <aside className="flex flex-col gap-3 lg:sticky lg:top-0 lg:self-start">
          <p className="hidden text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)] lg:block">{tst(locale, "stx.f.preview")}</p>
          <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
            <div className="relative bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))] px-4 py-3 text-white">
              <span className="absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
              <div className="relative flex flex-row items-center gap-2 lg:flex-col lg:items-stretch">
                <RouteEnd label={tst(locale, "stx.f.from")} name={from ? warehouseName(from, locale) : "—"} code={from?.code} />
                <span className="inline-flex size-7 shrink-0 items-center justify-center self-center rounded-full bg-white/15 ring-1 ring-white/25" aria-hidden>
                  <ArrowRight className="size-3.5 rtl:rotate-180 lg:hidden" />
                  <ArrowDown className="hidden size-3.5 lg:block" />
                </span>
                <RouteEnd label={tst(locale, "stx.f.to")} name={to ? warehouseName(to, locale) : "—"} code={to?.code} />
              </div>
            </div>
            <div className="grid grid-cols-2 border-b border-[var(--am-border-default)] text-center">
              <div className="border-e border-[var(--am-border-default)] px-2 py-2.5">
                <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tst(locale, "stx.f.linesCount")}</p>
                <p className="text-[15px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(filledLines.length, locale)}</p>
              </div>
              <div className="px-2 py-2.5">
                <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tst(locale, "stx.f.unitsCount")}</p>
                <p className="text-[15px] font-extrabold tabular-nums text-[var(--am-blue-700)]">{formatCount(totalUnits, locale)}</p>
              </div>
            </div>
            {filledLines.length === 0 ? (
              <p className="px-4 py-3 text-center text-[11.5px] font-medium text-[var(--am-text-muted)]">
                {from && to ? tst(locale, "stx.f.err.lines") : tst(locale, "stx.f.noRoute")}
              </p>
            ) : (
              <ul className="hidden max-h-[16rem] divide-y divide-[var(--am-border-default)] overflow-y-auto lg:block">
                {filledLines.map((l) => {
                  const item = itemById.get(l.itemId);
                  const after = l.available - l.qtyNum;
                  const destNow = toId ? qtyAt(toId, l.itemId) : 0;
                  return (
                    <li key={l.key} className="px-3.5 py-2">
                      <p className="truncate text-[12px] font-bold text-[var(--am-text-primary)]">
                        {item ? (locale === "ar" ? item.nameAr : item.nameEn) : l.itemId}
                      </p>
                      <p className="mt-0.5 flex items-center justify-between gap-2 text-[10.5px] font-semibold tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                        <span className={after < 0 ? "text-[var(--am-danger-600)]" : ""}>
                          {formatCount(l.available, locale)} → {formatCount(after, locale)}
                        </span>
                        {toId ? (
                          <span className="text-[var(--am-success-600)]">
                            {formatCount(destNow, locale)} → {formatCount(destNow + l.qtyNum, locale)}
                          </span>
                        ) : null}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <p className="hidden rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11px] font-medium text-[var(--am-text-secondary)] lg:block">
            {tst(locale, "stx.f.atomic")}
          </p>
        </aside>

        <div className="flex min-w-0 flex-col gap-3.5">
          {saveError ? (
            <p
              role="alert"
              className="flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]"
            >
              <CircleAlert className="size-4 shrink-0" aria-hidden />
              {saveError}
            </p>
          ) : null}

          <SectionCard step={1} icon={Route} title={tst(locale, "stx.f.section.route")}>
            <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
                  {tst(locale, "stx.f.from")}
                  <span className="ms-0.5 text-[var(--am-danger-600)]">*</span>
                </span>
                <EntitySelect
                  quickCreate="warehouse"
                  label={tst(locale, "stx.f.from")}
                  value={fromId}
                  onChange={(v) => {
                    setConfirmDiscard(false);
                    setFromId(v);
                  }}
                  options={warehouseOptions}
                  placeholder="—"
                  invalid={submitted && Boolean(routeErrors.from)}
                  required
                />
                <FieldError message={submitted || (fromId && routeErrors.from) ? routeErrors.from : undefined} />
              </div>
              <button
                type="button"
                className="am-focus-ring mt-0 inline-flex h-10 items-center justify-center gap-1 self-end rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12px] font-bold text-[var(--am-blue-700)] hover:border-[var(--am-blue-700)] disabled:opacity-40 sm:mb-0"
                disabled={!fromId && !toId}
                onClick={() => {
                  setFromId(toId);
                  setToId(fromId);
                }}
                aria-label={tst(locale, "stx.f.swap")}
                title={tst(locale, "stx.f.swap")}
              >
                <ArrowUpDown className="size-4 sm:hidden" aria-hidden />
                <ArrowLeftRight className="hidden size-4 sm:block" aria-hidden />
                <span className="sm:hidden">{tst(locale, "stx.f.swap")}</span>
              </button>
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
                  {tst(locale, "stx.f.to")}
                  <span className="ms-0.5 text-[var(--am-danger-600)]">*</span>
                </span>
                <EntitySelect
                  quickCreate="warehouse"
                  label={tst(locale, "stx.f.to")}
                  value={toId}
                  onChange={(v) => {
                    setConfirmDiscard(false);
                    setToId(v);
                  }}
                  options={warehouseOptions.filter((o) => o.id !== fromId)}
                  placeholder="—"
                  invalid={submitted && Boolean(routeErrors.to)}
                  required
                />
                <FieldError message={submitted || (toId && routeErrors.to) ? routeErrors.to : undefined} />
              </div>
            </div>
          </SectionCard>

          <SectionCard
            step={2}
            icon={Boxes}
            title={tst(locale, "stx.f.section.lines")}
            bodyClassName="flex flex-col gap-2.5"
            action={
              <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">
                {formatCount(lines.length, locale)}
              </span>
            }
          >
            {parsed.map((l, idx) => {
              // Before submit, only surface the live "more than available" check.
              const err = submitted
                ? lineErrors.get(l.key)
                : l.qtyNum > 0 && lineErrors.get(l.key)?.qty
                  ? { qty: lineErrors.get(l.key)?.qty }
                  : undefined;
              const item = l.itemId ? itemById.get(l.itemId) : undefined;
              const after = l.available - l.qtyNum;
              return (
                <div
                  key={l.key}
                  className="grid gap-2 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-2.5 sm:grid-cols-[1.5rem_minmax(0,1fr)_8.5rem_2.25rem] sm:items-start"
                >
                  <span className="hidden h-10 items-center justify-center text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)] sm:inline-flex">
                    {formatCount(idx + 1, locale)}
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <SearchableEntitySelect
                      label={tst(locale, "stx.f.item")}
                      value={l.itemId}
                      onChange={(v) => patchLine(l.key, { itemId: v })}
                      options={itemOptions(l.itemId)}
                      placeholder={tst(locale, "stx.f.item")}
                      invalid={Boolean(err?.item)}
                      scannable
                    />
                    {item && fromId ? (
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
                        <span dir="ltr" className="font-mono text-[var(--am-text-muted)]">
                          {item.itemCode}
                        </span>
                        <span>
                          {tst(locale, "stx.f.available")}:{" "}
                          <span className="tabular-nums text-[var(--am-text-primary)]">
                            {formatCount(l.available, locale)} {item.unitOfMeasure}
                          </span>
                        </span>
                        {l.qtyNum > 0 ? (
                          <span>
                            {tst(locale, "stx.f.after")}:{" "}
                            <span className={cn("tabular-nums", after < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-primary)]")}>
                              {formatCount(after, locale)}
                            </span>
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                    <FieldError message={err?.item} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <input
                      dir="ltr"
                      inputMode="decimal"
                      aria-label={tst(locale, "stx.f.qty")}
                      placeholder={tst(locale, "stx.f.qty")}
                      value={l.qty}
                      aria-invalid={Boolean(err?.qty) || undefined}
                      onChange={(e) => patchLine(l.key, { qty: e.target.value })}
                      className={cn(inputBase, "h-10 px-3 text-end font-bold tabular-nums", invalidClass(Boolean(err?.qty)))}
                    />
                    <FieldError message={err?.qty} />
                  </div>
                  <button
                    type="button"
                    className="am-focus-ring inline-flex h-10 items-center justify-center gap-1 rounded-[10px] text-[var(--am-danger-600)] hover:bg-[color-mix(in_srgb,var(--am-danger-600)_8%,transparent)] disabled:opacity-30"
                    disabled={lines.length <= 1}
                    onClick={() => setLines((prev) => prev.filter((x) => x.key !== l.key))}
                    aria-label={tst(locale, "stx.f.removeLine")}
                    title={tst(locale, "stx.f.removeLine")}
                  >
                    <Trash2 className="size-4" aria-hidden />
                    <span className="text-[12px] font-semibold sm:hidden">{tst(locale, "stx.f.removeLine")}</span>
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className="am-focus-ring inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))] text-[12.5px] font-bold text-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_5%,transparent)]"
              onClick={() => setLines((prev) => [...prev, newLine()])}
            >
              <Plus className="size-4" aria-hidden />
              {tst(locale, "stx.f.addLine")}
            </button>
          </SectionCard>

          <SectionCard step={3} icon={NotebookPen} title={tst(locale, "stx.f.section.notes")}>
            <div className="relative">
              <NotebookPen className="pointer-events-none absolute start-3 top-3 size-4 text-[var(--am-text-muted)]" aria-hidden />
              <textarea
                rows={2}
                aria-label={tst(locale, "stx.f.reason")}
                value={reason}
                maxLength={300}
                onChange={(e) => {
                  setConfirmDiscard(false);
                  setReason(e.target.value);
                }}
                placeholder={tst(locale, "stx.f.reasonPh")}
                className={cn(inputBase, "min-h-[64px] resize-y border-[var(--am-border-default)] py-2.5 ps-9 pe-3")}
              />
            </div>
          </SectionCard>
        </div>
      </form>
    </ModalDialog>
  );
}

function RouteEnd({ label, name, code }: { label: string; name: string; code?: string }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 rounded-[10px] bg-white/10 px-2.5 py-2 ring-1 ring-white/15">
      <Warehouse className="size-4 shrink-0 text-white/80" aria-hidden />
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-white/70">{label}</p>
        <p className="truncate text-[12.5px] font-bold">{name}</p>
        {code ? (
          <p className="truncate font-mono text-[10.5px] text-white/70" dir="ltr">
            {code}
          </p>
        ) : null}
      </div>
    </div>
  );
}

