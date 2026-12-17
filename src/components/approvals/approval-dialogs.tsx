"use client";

"use no memo";

import { useMemo, useState, type ReactNode } from "react";
import {
  Ban,
  CheckCircle2,
  CircleAlert,
  CornerUpLeft,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";

import {
  FIELD_CLASS,
  formatOpValue,
  opLabel,
  roleName,
  ruleThresholdLabel,
} from "@/components/approvals/approvals-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { approvalErrorMessage, tap } from "@/i18n/approvals";
import {
  APPROVAL_OPERATION_META,
  APPROVAL_OPERATION_TYPES,
  APPROVAL_ROLES,
  approvalChainFor,
  approveRequest,
  cancelApprovalRequest,
  createApprovalRequest,
  createApprovalRule,
  currentApprovalStep,
  deleteApprovalRule,
  EMPTY_APPROVAL_RULE_FORM,
  getApprovalRequestById,
  getApprovalRuleById,
  rejectRequest,
  requestsForRule,
  resubmitRequest,
  returnRequestForModification,
  setApprovalRuleStatus,
  submitDraftRequest,
  updateApprovalRule,
} from "@/lib/approvals-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";
import type {
  ApprovalOperationType,
  ApprovalRoleId,
  ApprovalRuleFormValues,
} from "@/types/approval-workflow";

export type ApprovalDecisionKind = "approve" | "reject" | "return" | "resubmit" | "cancel" | "submit";

export type ApprovalDialogState =
  | { kind: "rule"; ruleId?: string }
  | { kind: "deleteRule"; ruleId: string }
  | { kind: "request" }
  | { kind: ApprovalDecisionKind; requestId: string };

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
  extra,
}: {
  onCancel: () => void;
  onSubmit: () => void;
  submitLabel: string;
  tone?: "primary" | "danger";
  extra?: ReactNode;
}) {
  const { locale } = useLocale();
  return (
    <>
      <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onCancel}>
        {tap(locale, "apw.dlg.close")}
      </button>
      {extra}
      <button
        type="button"
        className={cn(
          "am-btn am-focus-ring min-w-[7.5rem]",
          tone === "danger" ? "am-btn--danger" : "am-btn--primary",
        )}
        onClick={onSubmit}
      >
        {submitLabel}
      </button>
    </>
  );
}

/** Chain preview (TA2-APW-01-05): which roles will decide, in order. */
function ChainPreview({ op, value }: { op: ApprovalOperationType; value: number | null }) {
  const { locale } = useLocale();
  const chain = approvalChainFor(op, value);
  return (
    <div className="rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3">
      <p className="mb-2 text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tap(locale, "apw.f.matchedChain")}</p>
      {chain.length === 0 ? (
        <p className="text-[12px] text-[var(--am-text-secondary)]">{tap(locale, "apw.f.noChain")}</p>
      ) : (
        <ol className="flex flex-wrap items-center gap-1.5">
          {chain.map((r, i) => (
            <li key={r.id} className="flex items-center gap-1.5">
              {i > 0 ? <span className="text-[var(--am-text-muted)] rtl:rotate-180" aria-hidden>→</span> : null}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 py-1 text-[11.5px] font-bold text-[var(--am-text-primary)]">
                <span className="inline-flex size-4 items-center justify-center rounded-full bg-[var(--am-blue-700)] text-[10px] text-white">
                  {i + 1}
                </span>
                {roleName(locale, r)}
                <span className="font-medium text-[var(--am-text-muted)]" dir="ltr">
                  {r.code}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/* ─────────────────────────── Rule form ─────────────────────────── */

function RuleDialog({ ruleId, onClose }: { ruleId?: string; onClose: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const existing = ruleId ? getApprovalRuleById(ruleId) : undefined;
  const [form, setForm] = useState<ApprovalRuleFormValues>(() =>
    existing
      ? {
          code: existing.code,
          operationType: existing.operationType,
          threshold: existing.threshold,
          conditionNote: existing.conditionNote,
          requiredRoleId: existing.requiredRoleId ?? "manager",
          requiredRoleEn: existing.requiredRoleEn,
          requiredRoleAr: existing.requiredRoleAr,
          sequence: existing.sequence,
          effectiveDate: existing.effectiveDate,
          status: existing.status,
        }
      : { ...EMPTY_APPROVAL_RULE_FORM, effectiveDate: todayIsoDate() },
  );
  const [error, setError] = useState<string | null>(null);
  const meta = APPROVAL_OPERATION_META[form.operationType];

  function setRole(id: ApprovalRoleId) {
    const role = APPROVAL_ROLES.find((r) => r.id === id)!;
    setForm({ ...form, requiredRoleId: id, requiredRoleEn: role.en, requiredRoleAr: role.ar });
  }

  function submit() {
    try {
      const values = { ...form, threshold: meta.unit === "none" ? null : form.threshold };
      if (existing) updateApprovalRule(existing.id, values);
      else createApprovalRule(values);
      toast.push(tap(locale, "apw.toast.ruleSaved"));
      onClose();
    } catch (e) {
      setError(approvalErrorMessage(locale, e));
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      variant="brand"
      icon={<ShieldCheck className="size-5" aria-hidden />}
      title={tap(locale, existing ? "apw.dlg.ruleEdit" : "apw.dlg.ruleNew")}
      subtitle={existing ? <span dir="ltr">{existing.code}</span> : undefined}
      size="lg"
      footer={<Footer onCancel={onClose} onSubmit={submit} submitLabel={tap(locale, "apw.dlg.save")} />}
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label={tap(locale, "apw.f.code")} hint={existing ? undefined : tap(locale, "apw.f.codeHint")}>
          <input
            className={FIELD_CLASS}
            value={form.code}
            dir="ltr"
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            placeholder="DISC-10"
          />
        </Field>
        <Field label={tap(locale, "apw.f.operation")} required>
          <select
            className={FIELD_CLASS}
            value={form.operationType}
            onChange={(e) => {
              const op = e.target.value as ApprovalOperationType;
              setForm({ ...form, operationType: op, threshold: APPROVAL_OPERATION_META[op].unit === "none" ? null : form.threshold });
            }}
          >
            {APPROVAL_OPERATION_TYPES.map((op) => (
              <option key={op} value={op}>
                {opLabel(locale, op)}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={`${tap(locale, "apw.f.threshold")}${meta.unit !== "none" ? ` (${tap(locale, `apw.unit.${meta.unit}`)})` : ""}`}
          hint={tap(locale, "apw.f.thresholdHint")}
        >
          <input
            type="number"
            min={0}
            step="any"
            className={FIELD_CLASS}
            dir="ltr"
            disabled={meta.unit === "none"}
            value={form.threshold ?? ""}
            onChange={(e) => setForm({ ...form, threshold: e.target.value === "" ? null : Number(e.target.value) })}
          />
        </Field>
        <Field label={tap(locale, "apw.f.role")} required>
          <select
            className={FIELD_CLASS}
            value={form.requiredRoleId ?? "manager"}
            onChange={(e) => setRole(e.target.value as ApprovalRoleId)}
          >
            {APPROVAL_ROLES.map((r) => (
              <option key={r.id} value={r.id}>
                {locale === "ar" ? r.ar : r.en}
              </option>
            ))}
          </select>
        </Field>
        <Field label={tap(locale, "apw.f.sequence")} hint={tap(locale, "apw.f.sequenceHint")}>
          <input
            type="number"
            min={1}
            step={1}
            className={FIELD_CLASS}
            dir="ltr"
            value={form.sequence}
            onChange={(e) => setForm({ ...form, sequence: Number(e.target.value) })}
          />
        </Field>
        <Field label={tap(locale, "apw.f.effective")} required>
          <input
            type="date"
            className={FIELD_CLASS}
            dir="ltr"
            value={form.effectiveDate}
            onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
          />
        </Field>
        <Field label={tap(locale, "apw.f.condition")} className="sm:col-span-2">
          <input
            className={FIELD_CLASS}
            value={form.conditionNote}
            onChange={(e) => setForm({ ...form, conditionNote: e.target.value })}
          />
        </Field>
        <Field label={tap(locale, "apw.f.status")} className="sm:col-span-2">
          <div
            role="radiogroup"
            aria-label={tap(locale, "apw.f.status")}
            className="inline-flex w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
          >
            {(["active", "inactive"] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={form.status === s}
                onClick={() => setForm({ ...form, status: s })}
                className={cn(
                  "am-focus-ring flex-1 rounded-[calc(var(--am-radius-md)-2px)] px-2.5 py-1.5 text-[12.5px] font-semibold am-transition-colors",
                  form.status === s
                    ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
                    : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
                )}
              >
                {tap(locale, s === "active" ? "apw.rules.active" : "apw.rules.inactive")}
              </button>
            ))}
          </div>
        </Field>
        {!meta.gateWired ? (
          <p className="flex items-start gap-2 rounded-[var(--am-radius-md)] bg-[var(--am-surface-page)] px-3 py-2 text-[12px] text-[var(--am-text-secondary)] sm:col-span-2">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
            {tap(locale, "apw.f.gateNote")}
          </p>
        ) : null}
        <div className="sm:col-span-2">
          <ErrorLine message={error} />
        </div>
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Delete rule ─────────────────────────── */

function DeleteRuleDialog({ ruleId, onClose, onDeleted }: { ruleId: string; onClose: () => void; onDeleted?: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const rule = getApprovalRuleById(ruleId);
  const inUse = requestsForRule(ruleId).length > 0;
  const [error, setError] = useState<string | null>(null);
  if (!rule) return null;

  function remove() {
    try {
      deleteApprovalRule(ruleId);
      toast.push(tap(locale, "apw.toast.ruleDeleted"));
      onClose();
      onDeleted?.();
    } catch (e) {
      setError(approvalErrorMessage(locale, e));
    }
  }

  function deactivate() {
    setApprovalRuleStatus(ruleId, "inactive");
    toast.push(tap(locale, "apw.toast.ruleStatus"));
    onClose();
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={tap(locale, "apw.dlg.deleteRule")}
      size="md"
      footer={
        inUse ? (
          <Footer
            onCancel={onClose}
            onSubmit={deactivate}
            submitLabel={tap(locale, "apw.dlg.deactivate")}
          />
        ) : (
          <Footer onCancel={onClose} onSubmit={remove} submitLabel={tap(locale, "apw.act.delete")} tone="danger" />
        )
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]">
            <Trash2 className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-bold text-[var(--am-text-primary)]" dir="ltr">
              {rule.code}
            </p>
            <p className="text-[12px] text-[var(--am-text-secondary)]">
              {opLabel(locale, rule.operationType)} · <span dir="ltr">{ruleThresholdLabel(locale, rule)}</span>
            </p>
          </div>
        </div>
        <p className="text-[13px] text-[var(--am-text-primary)]">
          {tap(locale, inUse ? "apw.dlg.deleteBlocked" : "apw.dlg.deleteConfirm")}
        </p>
        <ErrorLine message={error} />
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Raise request ─────────────────────────── */

const ENTITY_TYPES: Record<ApprovalOperationType, string> = {
  discount_above_threshold: "sales-invoice",
  purchase_invoice_above_threshold: "purchase-invoice",
  selling_price_change: "item",
  stock_adjustment: "stock-adjustment",
  profit_distribution: "profit-distribution",
  fiscal_year_close: "fiscal-year",
  partner_withdrawal: "partner-withdrawal",
  other: "other",
};

function RequestDialog({ onClose, onCreated }: { onClose: () => void; onCreated?: (id: string) => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const [op, setOp] = useState<ApprovalOperationType>("selling_price_change");
  const [entityId, setEntityId] = useState("");
  const [original, setOriginal] = useState("");
  const [proposed, setProposed] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const meta = APPROVAL_OPERATION_META[op];
  const numeric = useMemo(() => {
    const n = Number.parseFloat(proposed.replace(/,/g, ""));
    return Number.isFinite(n) ? n : null;
  }, [proposed]);

  function save(asDraft: boolean) {
    try {
      if (!reason.trim() && !asDraft) throw new Error("reason-required");
      const rec = createApprovalRequest({
        operationType: op,
        entityType: ENTITY_TYPES[op],
        entityId,
        originalValue: original.trim() || "—",
        proposedValue: proposed.trim() || "—",
        reason,
        relatedTransactionId: entityId.trim(),
        proposedNumeric: numeric,
        asDraft,
      });
      toast.push(tap(locale, asDraft ? "apw.toast.drafted" : "apw.toast.requested"));
      onClose();
      onCreated?.(rec.id);
    } catch (e) {
      setError(approvalErrorMessage(locale, e));
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      variant="brand"
      icon={<Send className="size-5 rtl:-scale-x-100" aria-hidden />}
      title={tap(locale, "apw.dlg.request")}
      size="lg"
      footer={
        <Footer
          onCancel={onClose}
          onSubmit={() => save(false)}
          submitLabel={tap(locale, "apw.dlg.submit")}
          extra={
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => save(true)}>
              {tap(locale, "apw.dlg.saveDraft")}
            </button>
          }
        />
      }
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label={tap(locale, "apw.f.operation")} required>
          <select className={FIELD_CLASS} value={op} onChange={(e) => setOp(e.target.value as ApprovalOperationType)}>
            {APPROVAL_OPERATION_TYPES.map((o) => (
              <option key={o} value={o}>
                {opLabel(locale, o)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={tap(locale, "apw.f.entityId")} required>
          <input className={FIELD_CLASS} dir="ltr" value={entityId} onChange={(e) => setEntityId(e.target.value)} />
        </Field>
        <Field label={tap(locale, "apw.f.original")}>
          <input className={FIELD_CLASS} dir="ltr" value={original} onChange={(e) => setOriginal(e.target.value)} />
        </Field>
        <Field
          label={`${tap(locale, "apw.f.proposed")}${meta.unit !== "none" ? ` (${tap(locale, `apw.unit.${meta.unit}`)})` : ""}`}
          hint={numeric != null && meta.unit !== "none" ? formatOpValue(locale, op, numeric) : undefined}
        >
          <input className={FIELD_CLASS} dir="ltr" value={proposed} onChange={(e) => setProposed(e.target.value)} />
        </Field>
        <Field label={tap(locale, "apw.f.reason")} required className="sm:col-span-2">
          <textarea className={cn(FIELD_CLASS, "min-h-[72px]")} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <div className="sm:col-span-2">
          <ChainPreview op={op} value={numeric} />
        </div>
        {meta.gateWired ? null : (
          <p className="flex items-start gap-2 text-[11.5px] text-[var(--am-text-secondary)] sm:col-span-2">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
            {tap(locale, "apw.d.manualOnly")}
          </p>
        )}
        <div className="sm:col-span-2">
          <ErrorLine message={error} />
        </div>
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Decisions ─────────────────────────── */

const DECISION_META: Record<
  ApprovalDecisionKind,
  { icon: typeof CheckCircle2; tone: "primary" | "danger"; commentKey: "apw.f.comment" | "apw.f.rejectReason" | "apw.f.returnComment"; required: boolean }
> = {
  approve: { icon: CheckCircle2, tone: "primary", commentKey: "apw.f.comment", required: false },
  reject: { icon: XCircle, tone: "danger", commentKey: "apw.f.rejectReason", required: true },
  return: { icon: CornerUpLeft, tone: "primary", commentKey: "apw.f.returnComment", required: true },
  resubmit: { icon: RotateCcw, tone: "primary", commentKey: "apw.f.comment", required: false },
  cancel: { icon: Ban, tone: "danger", commentKey: "apw.f.comment", required: false },
  submit: { icon: Send, tone: "primary", commentKey: "apw.f.comment", required: false },
};

function DecisionDialog({ kind, requestId, onClose }: { kind: ApprovalDecisionKind; requestId: string; onClose: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const req = getApprovalRequestById(requestId);
  const [comment, setComment] = useState("");
  const [proposed, setProposed] = useState(req?.proposedValue ?? "");
  const [reason, setReason] = useState(req?.reason ?? "");
  const [error, setError] = useState<string | null>(null);
  if (!req) return null;
  const meta = DECISION_META[kind];
  const Icon = meta.icon;
  const step = currentApprovalStep(req);
  const steps = req.steps ?? [];
  const isLastStep = !step || steps.filter((s) => s.status === "waiting").length === 0;

  const title =
    kind === "approve"
      ? tap(locale, isLastStep ? "apw.dlg.approve" : "apw.dlg.approveStep")
      : kind === "reject"
        ? tap(locale, "apw.dlg.reject")
        : kind === "return"
          ? tap(locale, "apw.dlg.return")
          : kind === "resubmit"
            ? tap(locale, "apw.dlg.resubmit")
            : kind === "submit"
              ? tap(locale, "apw.dlg.submit")
              : tap(locale, "apw.dlg.cancel");

  function run() {
    try {
      if (kind === "approve") {
        const next = approveRequest(req!.id, comment);
        toast.push(tap(locale, next.status === "approved" ? "apw.toast.approved" : "apw.toast.stepApproved"));
      } else if (kind === "reject") {
        rejectRequest(req!.id, comment);
        toast.push(tap(locale, "apw.toast.rejected"));
      } else if (kind === "return") {
        returnRequestForModification(req!.id, comment);
        toast.push(tap(locale, "apw.toast.returned"));
      } else if (kind === "resubmit") {
        resubmitRequest(req!.id, { proposedValue: proposed, reason, comment });
        toast.push(tap(locale, "apw.toast.resubmitted"));
      } else if (kind === "submit") {
        submitDraftRequest(req!.id);
        toast.push(tap(locale, "apw.toast.submitted"));
      } else {
        cancelApprovalRequest(req!.id, comment);
        toast.push(tap(locale, "apw.toast.cancelled"));
      }
      onClose();
    } catch (e) {
      setError(approvalErrorMessage(locale, e));
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      variant="brand"
      icon={<Icon className="size-5" aria-hidden />}
      title={title}
      subtitle={
        <span>
          <span dir="ltr">{req.id.toUpperCase()}</span> · {opLabel(locale, req.operationType)}
        </span>
      }
      size="md"
      footer={<Footer onCancel={onClose} onSubmit={run} submitLabel={title} tone={meta.tone} />}
    >
      <div className="flex flex-col gap-3.5">
        <dl className="grid grid-cols-2 gap-2 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3 text-[12px]">
          <div className="min-w-0">
            <dt className="text-[var(--am-text-muted)]">{tap(locale, "apw.f.original")}</dt>
            <dd className="truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
              {req.originalValue}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[var(--am-text-muted)]">{tap(locale, "apw.f.proposed")}</dt>
            <dd className="truncate font-bold text-[var(--am-blue-700)]" dir="ltr">
              {req.proposedValue}
            </dd>
          </div>
          {step && (kind === "approve" || kind === "reject" || kind === "return") ? (
            <div className="col-span-2 min-w-0">
              <dt className="text-[var(--am-text-muted)]">{tap(locale, "apw.d.kpi.step")}</dt>
              <dd className="font-bold text-[var(--am-text-primary)]">
                {step.sequence} / {steps.length} · {roleName(locale, step)}
              </dd>
            </div>
          ) : null}
        </dl>
        {kind === "resubmit" ? (
          <>
            {req.returnComment ? (
              <p className="rounded-[var(--am-radius-md)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] px-3 py-2 text-[12px] text-[var(--am-text-primary)]">
                <span className="font-bold">{tap(locale, "apw.d.returnNote")}: </span>
                {req.returnComment}
              </p>
            ) : null}
            <Field label={tap(locale, "apw.f.proposed")}>
              <input className={FIELD_CLASS} dir="ltr" value={proposed} onChange={(e) => setProposed(e.target.value)} />
            </Field>
            <Field label={tap(locale, "apw.f.reason")}>
              <textarea className={cn(FIELD_CLASS, "min-h-[64px]")} value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
          </>
        ) : null}
        {kind === "cancel" ? (
          <p className="text-[13px] text-[var(--am-text-primary)]">{tap(locale, "apw.dlg.cancelConfirm")}</p>
        ) : null}
        {kind !== "submit" ? (
          <Field label={tap(locale, meta.commentKey)} required={meta.required}>
            <textarea
              className={cn(FIELD_CLASS, "min-h-[72px]")}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              autoFocus
            />
          </Field>
        ) : null}
        <ErrorLine message={error} />
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Host ─────────────────────────── */

export function ApprovalDialogs({
  state,
  onClose,
  onRequestCreated,
  onRuleDeleted,
}: {
  state: ApprovalDialogState | null;
  onClose: () => void;
  onRequestCreated?: (id: string) => void;
  onRuleDeleted?: () => void;
}) {
  if (!state) return null;
  if (state.kind === "rule") return <RuleDialog ruleId={state.ruleId} onClose={onClose} />;
  if (state.kind === "deleteRule") return <DeleteRuleDialog ruleId={state.ruleId} onClose={onClose} onDeleted={onRuleDeleted} />;
  if (state.kind === "request") return <RequestDialog onClose={onClose} onCreated={onRequestCreated} />;
  return <DecisionDialog kind={state.kind} requestId={state.requestId} onClose={onClose} />;
}

/** Icon per decision action (banner / row buttons). */
export const DECISION_ICONS: Record<ApprovalDecisionKind, typeof CheckCircle2> = {
  approve: CheckCircle2,
  reject: XCircle,
  return: CornerUpLeft,
  resubmit: RotateCcw,
  cancel: Ban,
  submit: Send,
};

