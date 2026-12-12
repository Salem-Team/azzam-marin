"use client";

"use no memo";

import { useMemo, useState, type ReactNode } from "react";
import { BellRing, CheckCheck, CircleAlert, Eye, RotateCcw, Trash2, XCircle } from "lucide-react";

import {
  AlertTypeIcon,
  SEVERITY_COLOR,
  SEVERITY_ORDER,
  SeverityBadge,
  TYPE_ICON,
  alertTitle,
  conditionLabel,
  partyName,
  roleLabel,
  ruleName,
  severityLabel,
  typeLabel,
} from "@/components/alerts/alerts-shared";
import { FIELD_CLASS } from "@/components/approvals/approvals-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { alertRuleErrorMessage, tsa, type SmartAlertsKey } from "@/i18n/smart-alerts";
import {
  EMPTY_ALERT_RULE_FORM,
  SMART_ALERT_ROLES,
  SMART_ALERT_TYPE_FIELDS,
  SMART_ALERT_TYPES,
  createAlertRule,
  deleteAlertRule,
  getAlertRuleById,
  listAlertRules,
  ruleFormValues,
  updateAlertRule,
} from "@/lib/alert-rules-store";
import { nowIso } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import {
  acknowledgeSmartAlert,
  computeSmartAlerts,
  dismissSmartAlert,
  refreshSmartAlerts,
  reopenSmartAlert,
} from "@/lib/smart-alerts";
import { useLocale } from "@/providers/locale-provider";
import type {
  SmartAlertRoleId,
  SmartAlertRuleFormValues,
  SmartAlertRuleRecord,
  SmartAlertScope,
  SmartAlertType,
} from "@/types/smart-alert";

export type AlertDialogState =
  | { kind: "rule"; ruleId?: string; type?: SmartAlertType }
  | { kind: "deleteRule"; ruleId: string }
  | { kind: "ack" | "dismiss" | "reopen"; key: string; label: string }
  | { kind: "bulkAck"; keys: string[] };

/* ─────────────────────────── primitives ─────────────────────────── */

function Field({
  label,
  required,
  hint,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn("flex min-w-0 flex-col gap-1", className)}>
      <span className="text-[12px] font-medium text-[var(--am-text-secondary)]">
        {label}
        {required ? <span className="ms-0.5 text-[var(--am-danger-600)]">*</span> : null}
      </span>
      {children}
      {hint ? <span className="text-[11px] text-[var(--am-text-muted)]">{hint}</span> : null}
    </label>
  );
}

function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className={cn("min-w-0 rounded-[12px] border border-[var(--am-border-default)] p-3.5", className)}>
      <legend className="px-1 text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-blue-700)]">{title}</legend>
      {children}
    </fieldset>
  );
}

function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-medium text-[var(--am-danger-600)]"
    >
      <CircleAlert className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

function Footer({
  onCancel,
  onSubmit,
  submitLabel,
  tone = "primary",
}: {
  onCancel: () => void;
  onSubmit: () => void;
  submitLabel: string;
  tone?: "primary" | "danger";
}) {
  const { locale } = useLocale();
  return (
    <>
      <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onCancel}>
        {tsa(locale, "san.dlg.close")}
      </button>
      <button
        type="button"
        className={cn("am-btn am-focus-ring min-w-[7.5rem]", tone === "danger" ? "am-btn--danger" : "am-btn--primary")}
        onClick={onSubmit}
      >
        {submitLabel}
      </button>
    </>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "am-focus-ring flex-1 rounded-[calc(var(--am-radius-md)-2px)] px-2.5 py-1.5 text-[12.5px] font-semibold am-transition-colors",
            value === o.id
              ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
              : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function NumberInput({
  value,
  onChange,
  allowEmpty,
  min = 0,
  step = 1,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  allowEmpty?: boolean;
  min?: number;
  step?: number | "any";
}) {
  return (
    <input
      type="number"
      inputMode="numeric"
      min={min}
      step={step}
      dir="ltr"
      className={FIELD_CLASS}
      value={value ?? ""}
      onChange={(e) => {
        if (e.target.value === "") onChange(allowEmpty ? null : 0);
        else onChange(Number(e.target.value));
      }}
    />
  );
}

/* ─────────────────────────── Rule form ─────────────────────────── */

function previewAlerts(form: SmartAlertRuleFormValues, selfId: string | undefined) {
  const stamp = nowIso();
  const draft: SmartAlertRuleRecord = {
    ...form,
    code: form.code || "DRAFT",
    id: selfId ?? "__draft__",
    status: "active",
    createdAt: stamp,
    updatedAt: stamp,
  };
  const others = listAlertRules().filter(
    (r) => r.id !== draft.id && !(r.type === form.type && r.scope === form.scope),
  );
  try {
    return computeSmartAlerts(undefined, [draft, ...others]).filter((a) => a.ruleId === draft.id);
  } catch {
    return [];
  }
}

function RuleDialog({ ruleId, presetType, onClose }: { ruleId?: string; presetType?: SmartAlertType; onClose: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const existing = ruleId ? getAlertRuleById(ruleId) : undefined;
  const [form, setForm] = useState<SmartAlertRuleFormValues>(() => {
    if (existing) return ruleFormValues(existing);
    const type = presetType ?? EMPTY_ALERT_RULE_FORM.type;
    return { ...EMPTY_ALERT_RULE_FORM, type, scope: SMART_ALERT_TYPE_FIELDS[type].scopes[0]! };
  });
  const [error, setError] = useState<string | null>(null);
  const fields = SMART_ALERT_TYPE_FIELDS[form.type];
  const showTerms = fields.creditTerms === true || (fields.creditTerms === "sales" && form.scope === "sales");

  const preview = useMemo(() => previewAlerts(form, existing?.id), [form, existing?.id]);
  const bySeverity = SEVERITY_ORDER.map((s) => ({ s, n: preview.filter((a) => a.severity === s).length }));

  function set<K extends keyof SmartAlertRuleFormValues>(key: K, value: SmartAlertRuleFormValues[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setError(null);
  }

  function setType(type: SmartAlertType) {
    const f = SMART_ALERT_TYPE_FIELDS[type];
    setForm((prev) => ({
      ...prev,
      type,
      scope: f.scopes.includes(prev.scope) ? prev.scope : f.scopes[0]!,
      leadDays: f.leadDays ? prev.leadDays || (type === "due_invoice" ? 7 : 3) : 0,
      criticalDays: f.criticalDays ? prev.criticalDays : null,
    }));
    setError(null);
  }

  function toggleRole(id: SmartAlertRoleId) {
    set("visibleRoles", form.visibleRoles.includes(id) ? form.visibleRoles.filter((r) => r !== id) : [...form.visibleRoles, id]);
  }

  function submit() {
    try {
      if (existing) updateAlertRule(existing.id, form);
      else createAlertRule(form);
      refreshSmartAlerts();
      toast.push(tsa(locale, "san.toast.ruleSaved"));
      onClose();
    } catch (e) {
      setError(alertRuleErrorMessage(locale, e));
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      variant="brand"
      icon={<BellRing className="size-5" aria-hidden />}
      title={tsa(locale, existing ? "san.dlg.ruleEdit" : "san.dlg.ruleNew")}
      subtitle={existing ? <span dir="ltr">{existing.code}</span> : undefined}
      size="2xl"
      footer={<Footer onCancel={onClose} onSubmit={submit} submitLabel={tsa(locale, "san.dlg.save")} />}
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3.5">
          {/* Type picker */}
          <div role="radiogroup" aria-label={tsa(locale, "san.f.type")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SMART_ALERT_TYPES.map((t) => {
              const Icon = TYPE_ICON[t];
              const on = form.type === t;
              return (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={Boolean(existing)}
                  onClick={() => setType(t)}
                  className={cn(
                    "am-focus-ring flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-[11px] border px-2 py-2.5 text-center am-transition-colors",
                    on
                      ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
                      : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)] hover:border-[var(--am-blue-700)]",
                    existing && !on && "opacity-40",
                    existing && "cursor-not-allowed",
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                  <span className="text-[11.5px] font-bold leading-tight">{typeLabel(locale, t)}</span>
                </button>
              );
            })}
          </div>

          <Section title={tsa(locale, "san.f.section.rule")}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={tsa(locale, "san.f.nameEn")} required>
                <input className={FIELD_CLASS} dir="ltr" value={form.nameEn} onChange={(e) => set("nameEn", e.target.value)} />
              </Field>
              <Field label={tsa(locale, "san.f.nameAr")} required>
                <input className={FIELD_CLASS} dir="rtl" value={form.nameAr} onChange={(e) => set("nameAr", e.target.value)} />
              </Field>
              <Field label={tsa(locale, "san.f.code")} hint={existing ? undefined : tsa(locale, "san.f.codeHint")}>
                <input
                  className={FIELD_CLASS}
                  dir="ltr"
                  value={form.code}
                  placeholder="ALR-…"
                  onChange={(e) => set("code", e.target.value.toUpperCase())}
                />
              </Field>
              {fields.scopes.length > 1 ? (
                <Field label={tsa(locale, "san.f.scope")} required>
                  <Segmented<SmartAlertScope>
                    value={form.scope}
                    label={tsa(locale, "san.f.scope")}
                    onChange={(v) => set("scope", v)}
                    options={fields.scopes.map((s) => ({ id: s, label: tsa(locale, `san.scope.${s}` as SmartAlertsKey) }))}
                  />
                </Field>
              ) : null}
            </div>
          </Section>

          <Section title={tsa(locale, "san.f.section.thresholds")}>
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.stockMode ? (
                <Field label={tsa(locale, "san.f.stockMode")} className="sm:col-span-2">
                  <Segmented
                    value={form.stockMode}
                    label={tsa(locale, "san.f.stockMode")}
                    onChange={(v) => set("stockMode", v)}
                    options={(["below_min", "out_only"] as const).map((m) => ({ id: m, label: tsa(locale, `san.f.stock.${m}`) }))}
                  />
                </Field>
              ) : null}
              {fields.leadDays ? (
                <Field
                  label={tsa(locale, "san.f.leadDays")}
                  hint={tsa(locale, `san.f.leadDaysHint.${form.type}` as SmartAlertsKey)}
                >
                  <NumberInput value={form.leadDays} onChange={(v) => set("leadDays", v ?? 0)} />
                </Field>
              ) : null}
              {fields.graceDays ? (
                <Field label={tsa(locale, "san.f.graceDays")}>
                  <NumberInput value={form.graceDays} min={1} onChange={(v) => set("graceDays", v ?? 1)} />
                </Field>
              ) : null}
              {showTerms ? (
                <Field label={tsa(locale, "san.f.creditTerms")} hint={tsa(locale, "san.f.creditTermsHint")}>
                  <NumberInput value={form.creditTermsDays} onChange={(v) => set("creditTermsDays", v ?? 0)} />
                </Field>
              ) : null}
              {fields.criticalDays ? (
                <Field label={tsa(locale, "san.f.criticalDays")} hint={tsa(locale, "san.f.criticalHint")}>
                  <NumberInput value={form.criticalDays} min={1} allowEmpty onChange={(v) => set("criticalDays", v)} />
                </Field>
              ) : null}
              {fields.minAmount ? (
                <Field label={tsa(locale, "san.f.minAmount")}>
                  <NumberInput value={form.minAmount} step="any" onChange={(v) => set("minAmount", v ?? 0)} />
                </Field>
              ) : null}
              {fields.arrival ? (
                <label className="flex items-center gap-2 self-end rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-text-primary)] sm:col-span-2">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--am-blue-700)]"
                    checked={form.notifyOnArrival}
                    onChange={(e) => set("notifyOnArrival", e.target.checked)}
                  />
                  {tsa(locale, "san.f.arrival")}
                </label>
              ) : null}
            </div>
          </Section>

          <Section title={tsa(locale, "san.f.section.audience")}>
            <div className="flex flex-col gap-3">
              <Field label={tsa(locale, "san.f.roles")} hint={tsa(locale, "san.f.rolesHint")}>
                <div className="flex flex-wrap gap-1.5">
                  {SMART_ALERT_ROLES.map((r) => {
                    const on = form.visibleRoles.includes(r.id);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleRole(r.id)}
                        className={cn(
                          "am-focus-ring inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[12px] font-semibold am-transition-colors",
                          on
                            ? "border-[var(--am-blue-700)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
                            : "border-[var(--am-border-default)] text-[var(--am-text-secondary)] hover:border-[var(--am-blue-700)]",
                        )}
                      >
                        {on ? <CheckCheck className="size-3.5" aria-hidden /> : null}
                        {roleLabel(locale, r.id)}
                      </button>
                    );
                  })}
                </div>
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={tsa(locale, "san.f.status")}>
                  <Segmented
                    value={form.status}
                    label={tsa(locale, "san.f.status")}
                    onChange={(v) => set("status", v)}
                    options={(["active", "inactive"] as const).map((s) => ({ id: s, label: tsa(locale, `san.rules.${s}`) }))}
                  />
                </Field>
                <Field label={tsa(locale, "san.f.notes")}>
                  <input className={FIELD_CLASS} value={form.notes} onChange={(e) => set("notes", e.target.value)} />
                </Field>
              </div>
            </div>
          </Section>
          <ErrorLine message={error} />
        </div>

        {/* Live preview */}
        <aside className="flex min-w-0 flex-col gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3.5 lg:sticky lg:top-0 lg:self-start">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-blue-700)]">
            <Eye className="size-3.5" aria-hidden />
            {tsa(locale, "san.f.preview")}
          </p>
          <div className="flex items-center gap-3">
            <AlertTypeIcon type={form.type} severity={bySeverity.find((b) => b.n > 0)?.s ?? "info"} size="lg" muted={form.status === "inactive"} />
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">
                {ruleName(locale, { ...form })}
              </p>
              <p className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
                {form.status === "inactive"
                  ? tsa(locale, "san.f.previewInactive")
                  : preview.length === 0
                    ? tsa(locale, "san.f.previewNone")
                    : tsa(locale, "san.f.previewCount", { n: formatCount(preview.length, locale) })}
              </p>
            </div>
          </div>
          {form.status === "active" && preview.length > 0 ? (
            <>
              <div className="flex h-2 overflow-hidden rounded-full bg-[var(--am-surface-raised)]" aria-hidden>
                {bySeverity.map(({ s, n }) =>
                  n > 0 ? <span key={s} style={{ width: `${(n / preview.length) * 100}%`, background: SEVERITY_COLOR[s] }} /> : null,
                )}
              </div>
              <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {bySeverity.map(({ s, n }) => (
                  <li key={s} className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full" style={{ background: SEVERITY_COLOR[s] }} aria-hidden />
                    {severityLabel(locale, s)} <span className="tabular-nums text-[var(--am-text-primary)]">{formatCount(n, locale)}</span>
                  </li>
                ))}
              </ul>
              <ul className="flex flex-col divide-y divide-[var(--am-border-default)] rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)]">
                {preview.slice(0, 4).map((a) => (
                  <li key={a.key} className="flex items-center justify-between gap-2 px-2.5 py-2">
                    <span className="min-w-0">
                      <span className="block truncate text-[12px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                        {a.facts.entityRef}
                      </span>
                      <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                        {partyName(locale, a) || alertTitle(locale, a)} · {conditionLabel(locale, a)}
                      </span>
                    </span>
                    <SeverityBadge severity={a.severity} className="shrink-0" />
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <div className="rounded-[10px] border border-dashed border-[var(--am-border-default)] px-3 py-2">
            <p className="text-[11px] font-bold text-[var(--am-text-secondary)]">{tsa(locale, "san.f.severityGuide")}</p>
            <p className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]">
              {tsa(locale, `san.f.sev.${form.type}` as SmartAlertsKey)}
            </p>
          </div>
        </aside>
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Delete rule ─────────────────────────── */

function DeleteRuleDialog({ ruleId, onClose, onDeleted }: { ruleId: string; onClose: () => void; onDeleted?: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const rule = getAlertRuleById(ruleId);
  if (!rule) return null;
  return (
    <ModalDialog
      open
      onClose={onClose}
      size="md"
      icon={<Trash2 className="size-5" aria-hidden />}
      title={tsa(locale, "san.dlg.deleteTitle")}
      subtitle={
        <span>
          <span dir="ltr">{rule.code}</span> · {ruleName(locale, rule)}
        </span>
      }
      footer={
        <Footer
          tone="danger"
          onCancel={onClose}
          submitLabel={tsa(locale, "san.dlg.deleteConfirm")}
          onSubmit={() => {
            deleteAlertRule(rule.id);
            refreshSmartAlerts();
            toast.push(tsa(locale, "san.toast.ruleDeleted"));
            onClose();
            onDeleted?.();
          }}
        />
      }
    >
      <p className="text-[13px] text-[var(--am-text-secondary)]">{tsa(locale, "san.dlg.deleteBody")}</p>
    </ModalDialog>
  );
}

/* ─────────────────────────── Alert actions ─────────────────────────── */

const ACTION_META = {
  ack: { icon: CheckCheck, title: "san.dlg.ackTitle", body: "san.dlg.ackBody", field: "san.dlg.ackNote", submit: "san.act.ack", toast: "san.toast.ack" },
  dismiss: { icon: XCircle, title: "san.dlg.dismissTitle", body: "san.dlg.dismissBody", field: "san.dlg.dismissReason", submit: "san.act.dismiss", toast: "san.toast.dismissed" },
  reopen: { icon: RotateCcw, title: "san.dlg.reopenTitle", body: "san.dlg.reopenBody", field: "san.dlg.note", submit: "san.act.reopen", toast: "san.toast.reopened" },
} as const satisfies Record<string, { icon: typeof CheckCheck; title: SmartAlertsKey; body: SmartAlertsKey; field: SmartAlertsKey; submit: SmartAlertsKey; toast: SmartAlertsKey }>;

function AlertActionDialog({
  kind,
  alertKey,
  label,
  onClose,
}: {
  kind: "ack" | "dismiss" | "reopen";
  alertKey: string;
  label: string;
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const meta = ACTION_META[kind];
  const Icon = meta.icon;

  function submit() {
    if (kind === "dismiss" && !note.trim()) {
      setError(tsa(locale, "san.err.reason-required"));
      return;
    }
    if (kind === "ack") acknowledgeSmartAlert(alertKey, note);
    else if (kind === "dismiss") dismissSmartAlert(alertKey, note);
    else reopenSmartAlert(alertKey, note);
    toast.push(tsa(locale, meta.toast));
    onClose();
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="md"
      icon={<Icon className="size-5" aria-hidden />}
      title={tsa(locale, meta.title)}
      subtitle={label}
      footer={
        <Footer
          tone={kind === "dismiss" ? "danger" : "primary"}
          onCancel={onClose}
          onSubmit={submit}
          submitLabel={tsa(locale, meta.submit)}
        />
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-[13px] text-[var(--am-text-secondary)]">{tsa(locale, meta.body)}</p>
        <Field label={tsa(locale, meta.field)} required={kind === "dismiss"}>
          <textarea
            className={cn(FIELD_CLASS, "min-h-[84px] resize-y")}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setError(null);
            }}
          />
        </Field>
        <ErrorLine message={error} />
      </div>
    </ModalDialog>
  );
}

function BulkAckDialog({ keys, onClose }: { keys: string[]; onClose: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const [note, setNote] = useState("");
  return (
    <ModalDialog
      open
      onClose={onClose}
      size="md"
      icon={<CheckCheck className="size-5" aria-hidden />}
      title={tsa(locale, "san.dlg.bulkAckTitle")}
      footer={
        <Footer
          onCancel={onClose}
          submitLabel={tsa(locale, "san.act.ack")}
          onSubmit={() => {
            for (const k of keys) acknowledgeSmartAlert(k, note);
            toast.push(tsa(locale, "san.toast.bulkAck"));
            onClose();
          }}
        />
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {tsa(locale, "san.dlg.bulkAckBody", { n: formatCount(keys.length, locale) })}
        </p>
        <Field label={tsa(locale, "san.dlg.ackNote")}>
          <textarea className={cn(FIELD_CLASS, "min-h-[72px] resize-y")} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </ModalDialog>
  );
}

export function AlertDialogs({
  state,
  onClose,
  onRuleDeleted,
}: {
  state: AlertDialogState | null;
  onClose: () => void;
  onRuleDeleted?: () => void;
}) {
  if (!state) return null;
  switch (state.kind) {
    case "rule":
      return <RuleDialog key={state.ruleId ?? "new"} ruleId={state.ruleId} presetType={state.type} onClose={onClose} />;
    case "deleteRule":
      return <DeleteRuleDialog ruleId={state.ruleId} onClose={onClose} onDeleted={onRuleDeleted} />;
    case "bulkAck":
      return <BulkAckDialog keys={state.keys} onClose={onClose} />;
    default:
      return <AlertActionDialog kind={state.kind} alertKey={state.key} label={state.label} onClose={onClose} />;
  }
}
