"use client";

import { useState } from "react";
import { CalendarClock, Check, CircleAlert, ClipboardCheck, Lock, Pencil, UserRound } from "lucide-react";

import {
  actorName,
  ActorAvatar,
  entityLabel,
  ModuleChip,
  REVIEW_ICONS,
  ReviewBadge,
  SensitivityBadge,
  summaryOf,
} from "@/components/audit/audit-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { tal, type AuditLogHubKey } from "@/i18n/audit-log-hub";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import type { AuditReviewStatus, AuditRow } from "@/lib/audit/audit-log-hub";
import {
  AUDIT_REVIEW_NOTE_MAX,
  AUDIT_REVIEW_STATUSES,
  AuditReviewError,
  saveAuditReview,
  type AuditReview,
} from "@/lib/audit/audit-review-store";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

const VERDICT_TINT: Record<AuditReviewStatus, { on: string; dot: string; icon: string }> = {
  reviewed: {
    on: "border-[var(--am-success-600)] bg-[color-mix(in_srgb,var(--am-success-600)_7%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-success-600)]",
    dot: "bg-[var(--am-success-600)]",
    icon: "text-[var(--am-success-600)]",
  },
  follow_up: {
    on: "border-[var(--am-warning-600)] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-warning-600)]",
    dot: "bg-[var(--am-warning-600)]",
    icon: "text-[var(--am-warning-600)]",
  },
  flagged: {
    on: "border-[var(--am-danger-600)] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-danger-600)]",
    dot: "bg-[var(--am-danger-600)]",
    icon: "text-[var(--am-danger-600)]",
  },
};

interface Props {
  row: AuditRow;
  existing: AuditReview | null;
  onClose: () => void;
  onSaved?: (review: AuditReview) => void;
}

/**
 * Add / edit a management review of one audit entry. The entry is shown
 * read-only (lock); only the verdict + note are saved, with revision history.
 */
export function AuditReviewDialog({ row, existing, onClose, onSaved }: Props) {
  const { locale } = useLocale();
  const e = row.event;
  const isEdit = Boolean(existing);
  const [status, setStatus] = useState<AuditReviewStatus>(existing?.status ?? "reviewed");
  const [note, setNote] = useState(existing?.note ?? "");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const me = currentActivityActor();

  const trimmed = note.trim();
  const noteError =
    trimmed.length > AUDIT_REVIEW_NOTE_MAX
      ? tal(locale, "alx.dlg.noteTooLong")
      : status !== "reviewed" && !trimmed
        ? tal(locale, "alx.dlg.noteRequired")
        : null;
  const unchanged = isEdit && existing!.status === status && existing!.note === trimmed;

  function save() {
    setTouched(true);
    if (noteError) return;
    if (unchanged) {
      setError(tal(locale, "alx.dlg.unchanged"));
      return;
    }
    setSubmitting(true);
    try {
      const saved = saveAuditReview({
        eventId: e.id,
        status,
        note: trimmed,
        eventLabelEn: summaryOf(e, "en").slice(0, 80),
        eventLabelAr: summaryOf(e, "ar").slice(0, 80),
      });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      if (err instanceof AuditReviewError && err.code === "note-required") setError(tal(locale, "alx.dlg.noteRequired"));
      else if (err instanceof AuditReviewError && err.code === "note-too-long") setError(tal(locale, "alx.dlg.noteTooLong"));
      else setError(String(err));
    } finally {
      setSubmitting(false);
    }
  }

  const history = existing ? [...existing.revisions].reverse() : [];

  const footer = (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)] sm:inline-flex">
        <Lock className="size-3.5" aria-hidden />
        {tal(locale, "alx.dlg.subtitle")}
      </span>
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
          {tal(locale, "alx.dlg.cancel")}
        </button>
        <button type="button" className="am-btn am-btn--primary am-focus-ring" disabled={submitting} onClick={save}>
          <Check className="size-4" aria-hidden />
          {tal(locale, isEdit ? "alx.dlg.update" : "alx.dlg.save")}
        </button>
      </div>
    </div>
  );

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="xl"
      variant="brand"
      icon={isEdit ? <Pencil className="size-[18px]" aria-hidden /> : <ClipboardCheck className="size-5" aria-hidden />}
      title={tal(locale, isEdit ? "alx.dlg.editTitle" : "alx.dlg.addTitle")}
      subtitle={
        <span dir="ltr" className="font-mono font-bold text-white">
          {e.id}
        </span>
      }
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={footer}
    >
      <form
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          save();
        }}
        onKeyDown={(ev) => {
          if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
            ev.preventDefault();
            save();
          }
        }}
        className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]"
      >
        {/* Read-only entry card */}
        <aside className="flex min-w-0 flex-col gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 shadow-[var(--am-shadow-sm)]">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.03em] text-[var(--am-text-muted)]">
            <Lock className="size-3" aria-hidden />
            {tal(locale, "alx.dlg.entry")}
          </p>
          <p className="text-[13.5px] font-bold leading-snug text-[var(--am-text-primary)]" dir="auto">
            {summaryOf(e, locale)}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <SensitivityBadge level={row.sensitivity} />
            <ModuleChip module={row.module} />
          </div>
          <dl className="grid gap-2 rounded-[10px] bg-[var(--am-surface-page)] p-2.5 text-[11.5px]">
            <div className="flex items-center gap-2">
              <ActorAvatar name={actorName(e, locale)} size={26} />
              <div className="min-w-0">
                <dt className="sr-only">{tal(locale, "alx.col.user")}</dt>
                <dd className="truncate font-bold text-[var(--am-text-primary)]">{actorName(e, locale)}</dd>
                <dd className="truncate text-[var(--am-text-muted)]">{locale === "ar" ? e.actorRoleAr : e.actorRoleEn}</dd>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[var(--am-text-secondary)]">
              <CalendarClock className="size-3.5 shrink-0" aria-hidden />
              <dt className="sr-only">{tal(locale, "alx.col.time")}</dt>
              <dd className="tabular-nums">{formatDateTime(e.createdAt, locale)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[var(--am-text-muted)]">{tal(locale, "alx.col.record")}</dt>
              <dd className="truncate font-semibold text-[var(--am-text-primary)]">
                {entityLabel(e.entityType, locale)}{" "}
                <span dir="ltr" className="font-mono text-[11px] text-[var(--am-text-secondary)]">
                  {e.entityId || "—"}
                </span>
              </dd>
            </div>
          </dl>
          {existing ? (
            <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--am-text-muted)]">
              <ReviewBadge status={existing.status} />
              <span className="tabular-nums">{formatDateTime(existing.updatedAt, locale)}</span>
            </div>
          ) : null}
        </aside>

        <div className="flex min-w-0 flex-col gap-3.5">
          {error ? (
            <p
              role="alert"
              className="flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]"
            >
              <CircleAlert className="size-4 shrink-0" aria-hidden />
              {error}
            </p>
          ) : null}

          <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 shadow-[var(--am-shadow-sm)]">
            <h3 className="mb-2.5 flex items-center gap-2 text-[13px] font-bold text-[var(--am-text-primary)]">
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[11px] font-extrabold text-[var(--am-blue-700)]">1</span>
              {tal(locale, "alx.dlg.verdict")}
            </h3>
            <div role="radiogroup" aria-label={tal(locale, "alx.dlg.verdict")} className="grid gap-2 sm:grid-cols-3">
              {AUDIT_REVIEW_STATUSES.map((s) => {
                const selected = status === s;
                const Icon = REVIEW_ICONS[s];
                return (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setStatus(s);
                      setError(null);
                    }}
                    className={cn(
                      "am-focus-ring relative flex min-h-[92px] flex-col items-start gap-1.5 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors",
                      selected
                        ? VERDICT_TINT[s].on
                        : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))]",
                    )}
                  >
                    {selected ? (
                      <span className={cn("absolute end-2 top-2 inline-flex size-4 items-center justify-center rounded-full text-white", VERDICT_TINT[s].dot)} aria-hidden>
                        <Check className="size-3" />
                      </span>
                    ) : null}
                    <Icon className={cn("size-5", selected ? VERDICT_TINT[s].icon : "text-[var(--am-text-secondary)]")} aria-hidden />
                    <span className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{tal(locale, `alx.rv.${s}` as AuditLogHubKey)}</span>
                    <span className="text-[11px] leading-tight text-[var(--am-text-muted)]">{tal(locale, `alx.dlg.verdict.${s}` as AuditLogHubKey)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 shadow-[var(--am-shadow-sm)]">
            <h3 className="mb-2.5 flex items-center gap-2 text-[13px] font-bold text-[var(--am-text-primary)]">
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[11px] font-extrabold text-[var(--am-blue-700)]">2</span>
              <label htmlFor="alx-review-note">
                {tal(locale, "alx.dlg.note")}
                {status !== "reviewed" ? <span className="ms-0.5 text-[var(--am-danger-600)]">*</span> : null}
              </label>
            </h3>
            <textarea
              id="alx-review-note"
              rows={4}
              dir="auto"
              value={note}
              maxLength={AUDIT_REVIEW_NOTE_MAX + 50}
              onChange={(ev) => {
                setNote(ev.target.value);
                setError(null);
              }}
              onBlur={() => setTouched(true)}
              placeholder={tal(locale, "alx.dlg.notePlaceholder")}
              aria-invalid={Boolean(touched && noteError)}
              aria-describedby="alx-review-note-hint"
              className={cn(
                "am-focus-ring w-full resize-y rounded-[8px] border bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] text-[var(--am-text-primary)]",
                touched && noteError ? "border-[var(--am-danger-600)]" : "border-[var(--am-border-default)]",
              )}
            />
            <div id="alx-review-note-hint" className="mt-1 flex items-center justify-between gap-2 text-[11px]">
              <span className={cn("font-semibold", touched && noteError ? "text-[var(--am-danger-600)]" : "text-transparent")}>{noteError ?? "."}</span>
              <span className={cn("tabular-nums", trimmed.length > AUDIT_REVIEW_NOTE_MAX ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]")} dir="ltr">
                {trimmed.length}/{AUDIT_REVIEW_NOTE_MAX}
              </span>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-[var(--am-text-secondary)]">
              <UserRound className="size-3.5" aria-hidden />
              {tal(locale, "alx.dlg.reviewer")}:{" "}
              <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, me)}</span>
              <span className="text-[var(--am-text-muted)]">· {activityActorDisplayRole(locale, me)}</span>
            </p>
          </section>

          {history.length > 0 ? (
            <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5">
              <h3 className="mb-2 text-[12px] font-bold text-[var(--am-text-secondary)]">{tal(locale, "alx.dlg.history")}</h3>
              <ol className="flex max-h-40 flex-col gap-2 overflow-y-auto">
                {history.map((h, i) => (
                  <li key={`${h.at}-${i}`} className="border-s-2 border-[var(--am-border-default)] ps-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--am-text-muted)]">
                      <ReviewBadge status={h.status} />
                      <span className="font-semibold text-[var(--am-text-secondary)]">{activityActorDisplayName(locale, h.actor)}</span>
                      <span className="tabular-nums">{formatDateTime(h.at, locale)}</span>
                    </div>
                    {h.note ? (
                      <p className="mt-0.5 text-[12px] text-[var(--am-text-primary)]" dir="auto">
                        {h.note}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>
      </form>
    </ModalDialog>
  );
}
