"use client";

"use no memo";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Database,
  ExternalLink,
  Fingerprint,
  GitCompareArrows,
  Globe,
  History,
  IdCard,
  Layers,
  ListChecks,
  Pencil,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Tag,
  UserRound,
  UsersRound,
} from "lucide-react";

import {
  ActorAvatar,
  actorName,
  actorRole,
  entityLabel,
  KindBadge,
  MODULE_ICONS,
  ModuleChip,
  ReviewBadge,
  SensitivityBadge,
  summaryOf,
} from "@/components/audit/audit-shared";
import { AuditReviewDialog } from "@/components/audit/audit-review-dialog";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { ProfileRow, TableCard } from "@/components/stock-movements/movements-shared";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { EmptyState, TH, THEAD } from "@/components/warehouses/warehouses-shared";
import { tal, type AuditLogHubKey } from "@/i18n/audit-log-hub";
import { currentActivityActor } from "@/lib/activity-actor";
import { buildAuditEventRecord, buildAuditRows, type AuditDiffRow, type AuditRow } from "@/lib/audit/audit-log-hub";
import { useAuditReviews } from "@/lib/audit/audit-review-store";
import { auditRecordHref } from "@/lib/audit/audit-taxonomy";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime, formatTime } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { auditEntryDetailsHref, auditLogHref } from "@/lib/record-routes";
import { useAllSupplierAudit } from "@/lib/suppliers/supplier-audit";
import { auditFieldLabel } from "@/lib/audit/audit-field-labels";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

const CHANGE_TINT: Record<AuditDiffRow["change"], string> = {
  changed: "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
  added: "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  removed: "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
  same: "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]",
};

function Value({ v, tone }: { v: string | null; tone: "before" | "after" }) {
  if (v == null || v === "") return <span className="text-[var(--am-text-muted)]">—</span>;
  return (
    <span
      className={cn(
        "inline-block max-w-full break-all rounded-[6px] px-1.5 py-0.5 font-mono text-[11.5px]",
        tone === "before"
          ? "bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] text-[var(--am-text-primary)]"
          : "bg-[color-mix(in_srgb,var(--am-success-600)_8%,var(--am-surface-raised))] text-[var(--am-text-primary)]",
      )}
      dir="ltr"
    >
      {v}
    </span>
  );
}

function TrailTable({ rows, currentId }: { rows: AuditRow[]; currentId: string }) {
  const { locale } = useLocale();
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="am-table w-full min-w-[860px] text-[12.5px]">
          <thead className={THEAD}>
            <tr>
              <th className={TH}>{tal(locale, "alx.col.time")}</th>
              <th className={TH}>{tal(locale, "alx.col.user")}</th>
              <th className={TH}>{tal(locale, "alx.col.action")}</th>
              <th className={TH}>{tal(locale, "alx.col.summary")}</th>
              <th className={TH}>{tal(locale, "alx.col.sensitivity")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const e = r.event;
              const current = e.id === currentId;
              return (
                <RecordTableRow key={e.id} className={current ? "bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]" : undefined}>
                  <td className="whitespace-nowrap px-3 py-2.5 text-[12px] tabular-nums">
                    <StretchedRecordLink href={auditEntryDetailsHref(e.id)} label={`${tal(locale, "alx.log.open")} ${e.id}`}>
                      <span className="font-semibold text-[var(--am-blue-700)]">{formatDateTime(e.createdAt, locale)}</span>
                    </StretchedRecordLink>
                    {current ? (
                      <span className="ms-2 rounded-full bg-[var(--am-blue-100)] px-1.5 text-[10px] font-bold text-[var(--am-blue-700)]">{tal(locale, "alx.d.current")}</span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2.5 text-[12px] font-semibold text-[var(--am-text-primary)]">{actorName(e, locale)}</td>
                  <td className="px-3 py-2.5">
                    <KindBadge kind={r.kind} />
                  </td>
                  <td className="max-w-[360px] px-3 py-2.5">
                    <span className="line-clamp-2 text-[12px] text-[var(--am-text-primary)]" dir="auto">
                      {summaryOf(e, locale)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <SensitivityBadge level={r.sensitivity} />
                  </td>
                </RecordTableRow>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
        {rows.map((r) => (
          <li key={r.event.id}>
            <RecordCardLink href={auditEntryDetailsHref(r.event.id)} label={summaryOf(r.event, locale)} className="block px-3.5 py-3">
              <span className="line-clamp-2 text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="auto">
                {summaryOf(r.event, locale)}
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--am-text-muted)]">
                <KindBadge kind={r.kind} />
                <span>{actorName(r.event, locale)}</span>·<span className="tabular-nums">{formatDateTime(r.event.createdAt, locale)}</span>
              </span>
            </RecordCardLink>
          </li>
        ))}
      </ul>
    </>
  );
}

function AuditRecordInner({ eventId }: { eventId: string }) {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const activity = useClientActivity();
  const supplierAudit = useAllSupplierAudit();
  const reviewList = useAuditReviews();
  const items = useItems();
  const [reviewOpen, setReviewOpen] = useState(false);
  const [showSame, setShowSame] = useState(false);

  const session = currentActivityActor();
  const rows = useMemo(
    () => (mounted ? buildAuditRows(activity, supplierAudit, session) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mounted, activity, supplierAudit],
  );
  const record = useMemo(() => (mounted ? buildAuditEventRecord(rows, eventId) : null), [mounted, rows, eventId]);
  const review = reviewList.find((r) => r.eventId === eventId) ?? null;
  const codeById = useMemo(() => new Map(items.map((i) => [i.id, i.itemCode] as const)), [items]);

  if (!mounted) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
        <div className="am-kpi-grid" data-count="5" data-compact="true">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-[88px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
          ))}
        </div>
        <span className="sr-only">{tal(locale, "alx.d.loading")}</span>
      </PageFrame>
    );
  }

  if (!record) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={ScrollText} label={tal(locale, "alx.d.notFound")} />
        <Link href="/audit-log" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tal(locale, "alx.d.back")}
        </Link>
      </PageFrame>
    );
  }

  const { row, diff, trail, sessionContext } = record;
  const e = row.event;
  const name = actorName(e, locale);
  const role = actorRole(e, locale);
  const ModuleIcon = MODULE_ICONS[row.module];
  const recordHref = auditRecordHref(e.entityType, e.entityId, { itemCodeById: (id) => codeById.get(id) });
  const changed = diff.rows.filter((d) => d.change !== "same");
  const sameCount = diff.rows.length - changed.length;
  const visibleDiff = showSame ? diff.rows : changed;
  const reviewKey = review?.status ?? "none";

  const kpis = [
    {
      id: "sens",
      icon: row.sensitivity === "high" ? ShieldAlert : ShieldCheck,
      tone: row.sensitivity === "high" ? ("red" as const) : row.sensitivity === "medium" ? ("orange" as const) : ("blue" as const),
      label: tal(locale, "alx.d.kpi.sensitivity"),
      value: tal(locale, `alx.sens.${row.sensitivity}` as AuditLogHubKey),
      footer: row.operations.length ? tal(locale, `alx.op.${row.operations[row.operations.length - 1]}` as AuditLogHubKey) : tal(locale, `alx.kind.${row.kind}` as AuditLogHubKey),
    },
    {
      id: "fields",
      icon: GitCompareArrows,
      tone: "purple" as const,
      label: tal(locale, "alx.d.kpi.fields"),
      value: diff.structured ? formatCount(changed.length, locale) : row.hasDiff ? "—" : "0",
      footer: row.hasDiff ? `${formatCount(diff.rows.length, locale)} · ${tal(locale, "alx.d.field")}` : tal(locale, "alx.d.kpi.fieldsNone"),
    },
    {
      id: "trail",
      icon: History,
      tone: "blue" as const,
      label: tal(locale, "alx.d.kpi.trail"),
      value: formatCount(trail.length, locale),
      footer: tal(locale, "alx.d.kpi.trailFoot"),
    },
    {
      id: "user",
      icon: UsersRound,
      tone: "blue" as const,
      label: tal(locale, "alx.d.kpi.user"),
      value: formatCount(record.actorTotals.events, locale),
      footer: `${formatCount(record.actorTotals.sensitive, locale)} ${tal(locale, "alx.d.kpi.userFoot")}`,
    },
    {
      id: "review",
      icon: ClipboardCheck,
      tone: reviewKey === "reviewed" ? ("green" as const) : reviewKey === "flagged" ? ("red" as const) : reviewKey === "follow_up" ? ("orange" as const) : ("purple" as const),
      label: tal(locale, "alx.d.kpi.review"),
      value: tal(locale, `alx.rv.${reviewKey}` as AuditLogHubKey),
      footer: review ? formatDateTime(review.updatedAt, locale) : tal(locale, "alx.d.reviewEmpty"),
    },
  ];

  const detailsCard = (
    <DashboardCard
      title={tal(locale, "alx.d.details")}
      icon={<ScrollText className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] px-3.5 py-1"
    >
      <ProfileRow icon={Fingerprint} label={tal(locale, "alx.col.id")} value={<span className="font-mono text-[12px]">{e.id}</span>} ltr />
      <ProfileRow icon={CalendarClock} label={tal(locale, "alx.col.time")} value={formatDateTime(e.createdAt, locale)} />
      <ProfileRow icon={Tag} label={tal(locale, "alx.col.action")} value={<span className="flex flex-wrap items-center gap-1.5"><KindBadge kind={row.kind} /><span className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">{e.action}</span></span>} />
      <ProfileRow icon={Layers} label={tal(locale, "alx.col.module")} value={<ModuleChip module={row.module} />} />
      <ProfileRow
        icon={Database}
        label={tal(locale, "alx.col.record")}
        value={
          <span className="flex flex-wrap items-center gap-1.5">
            {entityLabel(e.entityType, locale)}
            {recordHref ? (
              <Link href={recordHref} className="am-focus-ring rounded font-mono text-[12px] text-[var(--am-blue-700)] hover:underline" dir="ltr">
                {e.entityId}
              </Link>
            ) : (
              <span className="font-mono text-[12px] text-[var(--am-text-secondary)]" dir="ltr">
                {e.entityId || "—"}
              </span>
            )}
          </span>
        }
      />
      <ProfileRow icon={Globe} label={tal(locale, "alx.col.ip")} value={<span className="text-[var(--am-text-muted)]">{e.ipAddress ?? tal(locale, "alx.ipUnavailable")}</span>} />
      <ProfileRow icon={ListChecks} label={tal(locale, "alx.col.ops")} value={row.operations.length ? row.operations.map((o) => tal(locale, `alx.op.${o}` as AuditLogHubKey)).join(" · ") : "—"} />
      <ProfileRow icon={ScrollText} label={tal(locale, "alx.d.source")} value={tal(locale, `alx.d.source.${row.source}` as AuditLogHubKey)} />
    </DashboardCard>
  );

  const actorCard = (
    <DashboardCard
      title={tal(locale, "alx.d.who")}
      icon={<UserRound className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3.5"
      action={
        e.actorUserId ? (
          <Link href={auditLogHref({ actor: e.actorUserId })} className="am-focus-ring rounded text-[12px] font-bold text-[var(--am-blue-700)] hover:underline">
            {tal(locale, "alx.d.userHistory")}
          </Link>
        ) : null
      }
    >
      <div className="flex items-center gap-3">
        <ActorAvatar name={name} size={48} />
        <div className="min-w-0">
          <p className="truncate text-[14px] font-bold text-[var(--am-text-primary)]">{name}</p>
          <p className="truncate text-[12px] font-semibold text-[var(--am-text-muted)]">{role || "—"}</p>
        </div>
      </div>
      <dl className="grid gap-2 rounded-[10px] bg-[var(--am-surface-page)] p-2.5 text-[11.5px]">
        <div className="flex min-w-0 items-center gap-2">
          <AtSign className="size-3.5 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
          <dt className="sr-only">{tal(locale, "alx.d.email")}</dt>
          <dd className="truncate font-semibold text-[var(--am-text-primary)]" dir="ltr">
            {e.actorEmail || "—"}
          </dd>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <IdCard className="size-3.5 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
          <dt className="sr-only">{tal(locale, "alx.d.userId")}</dt>
          <dd className="truncate font-mono text-[var(--am-text-secondary)]" dir="ltr">
            {e.actorUserId || "—"}
          </dd>
        </div>
      </dl>
      <div className="min-h-0">
        <p className="mb-1.5 text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tal(locale, "alx.d.session")}</p>
        {sessionContext.length === 0 ? (
          <p className="text-[12px] text-[var(--am-text-muted)]">{tal(locale, "alx.d.sessionEmpty")}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {sessionContext.slice(0, 4).map((r) => (
              <li key={r.event.id}>
                <Link href={auditEntryDetailsHref(r.event.id)} className="am-focus-ring flex items-center justify-between gap-2 rounded-[8px] px-2 py-1 text-[12px] hover:bg-[var(--am-surface-page)]">
                  <span className="min-w-0 truncate text-[var(--am-text-primary)]" dir="auto">
                    {summaryOf(r.event, locale)}
                  </span>
                  <span className="shrink-0 text-[10.5px] tabular-nums text-[var(--am-text-muted)]">{formatTime(r.event.createdAt, locale)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DashboardCard>
  );

  const reviewCard = (
    <DashboardCard
      title={tal(locale, "alx.d.review")}
      icon={<ClipboardCheck className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3.5"
    >
      {review ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ReviewBadge status={review.status} />
            <span className="text-[11px] tabular-nums text-[var(--am-text-muted)]">{formatDateTime(review.updatedAt, locale)}</span>
          </div>
          {review.note ? (
            <p className="rounded-[10px] bg-[var(--am-surface-page)] p-2.5 text-[12.5px] text-[var(--am-text-primary)]" dir="auto">
              {review.note}
            </p>
          ) : null}
          <p className="text-[11.5px] text-[var(--am-text-secondary)]">
            {tal(locale, "alx.d.reviewBy")} <span className="font-bold text-[var(--am-text-primary)]">{locale === "ar" ? review.reviewer.nameAr : review.reviewer.nameEn}</span>
          </p>
          {review.revisions.length > 1 ? (
            <ol className="flex flex-col gap-1.5 border-t border-[var(--am-border-default)] pt-2">
              {[...review.revisions].reverse().slice(1, 4).map((h, i) => (
                <li key={`${h.at}-${i}`} className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--am-text-muted)]">
                  <ReviewBadge status={h.status} compact />
                  <span className="tabular-nums">{formatDateTime(h.at, locale)}</span>
                  {h.note ? <span className="min-w-0 truncate text-[var(--am-text-secondary)]">— {h.note}</span> : null}
                </li>
              ))}
            </ol>
          ) : null}
          <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring mt-auto self-start" onClick={() => setReviewOpen(true)}>
            <Pencil className="size-3.5" aria-hidden />
            {tal(locale, "alx.d.reviewEdit")}
          </button>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-2 text-center">
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
            <ClipboardCheck className="size-5" aria-hidden />
          </span>
          <p className="text-[12.5px] font-medium text-[var(--am-text-secondary)]">{tal(locale, "alx.d.reviewEmpty")}</p>
          <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={() => setReviewOpen(true)}>
            {tal(locale, "alx.d.reviewAdd")}
          </button>
        </div>
      )}
    </DashboardCard>
  );

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link href="/audit-log" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tal(locale, "alx.d.back")}
              </Link>
            }
            title={<span dir="auto">{summaryOf(e, locale)}</span>}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                  <ModuleIcon className="size-3" aria-hidden />
                  {tal(locale, `alx.kind.${row.kind}` as AuditLogHubKey)}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                    row.sensitivity === "high" ? "bg-[var(--am-danger-600)] text-white" : "bg-white/15 text-white",
                  )}
                >
                  {tal(locale, `alx.sens.${row.sensitivity}` as AuditLogHubKey)}
                </span>
                <span className="inline-flex items-center gap-1 text-white/85">
                  <UserRound className="size-3" aria-hidden />
                  {name}
                </span>
                <span className="inline-flex items-center gap-1 text-white/75 tabular-nums">
                  <CalendarClock className="size-3" aria-hidden />
                  {formatDateTime(e.createdAt, locale)}
                </span>
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/30 lg:size-14">
                <ModuleIcon className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <span className="inline-flex items-center gap-1">
                  {record.previousId ? (
                    <Link href={auditEntryDetailsHref(record.previousId)} className={BANNER_GHOST_BUTTON_CLASS} aria-label={tal(locale, "alx.d.older")} title={tal(locale, "alx.d.older")}>
                      <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
                    </Link>
                  ) : null}
                  {record.nextId ? (
                    <Link href={auditEntryDetailsHref(record.nextId)} className={BANNER_GHOST_BUTTON_CLASS} aria-label={tal(locale, "alx.d.newer")} title={tal(locale, "alx.d.newer")}>
                      <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
                    </Link>
                  ) : null}
                </span>
                {recordHref ? (
                  <Link href={recordHref} className={BANNER_GHOST_BUTTON_CLASS}>
                    <ExternalLink className="size-3.5" aria-hidden />
                    <span className="max-md:sr-only">{tal(locale, "alx.d.openRecord")}</span>
                  </Link>
                ) : null}
                <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setReviewOpen(true)}>
                  <ClipboardCheck className="size-3.5" aria-hidden />
                  <span className="max-sm:sr-only">{tal(locale, review ? "alx.d.reviewEdit" : "alx.d.reviewAdd")}</span>
                </button>
              </>
            }
          />
          <div className="am-dash-kpi-overlap relative z-10">
            <div className="am-kpi-grid" data-count="5" data-compact="true" role="list" aria-label="KPIs">
              {kpis.map(({ id, ...k }) => (
                <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                  <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="am-ptr-mid-grid relative z-[1]">
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            {detailsCard}
          </div>
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            {actorCard}
          </div>
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            {reviewCard}
          </div>
        </div>

        <div className="relative z-[1]">
          <TableCard
            title={tal(locale, "alx.d.diff")}
            icon={GitCompareArrows}
            action={
              diff.structured && sameCount > 0 ? (
                <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={() => setShowSame((v) => !v)}>
                  {tal(locale, showSame ? "alx.d.hideSame" : "alx.d.showSame")} <span className="tabular-nums">({formatCount(sameCount, locale)})</span>
                </button>
              ) : null
            }
          >
            {!row.hasDiff ? (
              <EmptyState icon={GitCompareArrows} label={tal(locale, "alx.d.diffEmpty")} />
            ) : diff.structured ? (
              visibleDiff.length === 0 ? (
                <EmptyState icon={GitCompareArrows} label={tal(locale, "alx.d.diffEmpty")} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="am-table w-full min-w-[620px] text-[12.5px]">
                    <thead className={THEAD}>
                      <tr>
                        <th className={TH}>{tal(locale, "alx.d.field")}</th>
                        <th className={TH}>{tal(locale, "alx.d.before")}</th>
                        <th className="w-8 px-1" aria-hidden />
                        <th className={TH}>{tal(locale, "alx.d.after")}</th>
                        <th className={TH}>{tal(locale, "alx.col.action")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleDiff.map((d) => (
                        <tr key={d.field} className="border-t border-[var(--am-border-default)]">
                          <td className="px-3 py-2.5 text-[12px] font-bold text-[var(--am-text-primary)]" title={d.field}>
                            {auditFieldLabel(d.field, locale)}
                          </td>
                          <td className="max-w-[320px] px-3 py-2.5">
                            <Value v={d.before} tone="before" />
                          </td>
                          <td className="px-1 text-center text-[var(--am-text-muted)]">
                            <ArrowRight className="inline size-3.5 rtl:rotate-180" aria-hidden />
                          </td>
                          <td className="max-w-[320px] px-3 py-2.5">
                            <Value v={d.after} tone="after" />
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-semibold", CHANGE_TINT[d.change])}>
                              {tal(locale, `alx.d.change.${d.change}` as AuditLogHubKey)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="grid gap-3 p-3 md:grid-cols-2">
                {(
                  [
                    ["alx.d.rawBefore", diff.rawBefore],
                    ["alx.d.rawAfter", diff.rawAfter],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <p className="mb-1 text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tal(locale, k)}</p>
                    <pre className="max-h-64 overflow-auto rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-2.5 text-[11.5px]" dir="ltr">
                      {v || "—"}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </TableCard>
        </div>

        <div className="relative z-[1]">
          <TableCard
            title={tal(locale, "alx.d.trail")}
            icon={History}
            action={
              e.entityId ? (
                <Link href={auditLogHref({ entityType: e.entityType, entityId: e.entityId })} className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
                  {tal(locale, "alx.d.recordHistory")}
                </Link>
              ) : null
            }
          >
            {trail.length <= 1 ? <EmptyState icon={History} label={tal(locale, "alx.d.trailOnly")} /> : <TrailTable rows={trail} currentId={e.id} />}
          </TableCard>
        </div>

        <p
          role="note"
          className="relative z-[1] rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]"
        >
          {tal(locale, "alx.d.honesty")}
        </p>
      </div>

      {reviewOpen ? (
        <AuditReviewDialog row={row} existing={review} onClose={() => setReviewOpen(false)} onSaved={() => toast.push(tal(locale, "alx.toast.reviewSaved"))} />
      ) : null}
    </PageFrame>
  );
}

export function AuditRecordView({ eventId }: { eventId: string }) {
  return (
    <ToastProvider>
      <AuditRecordInner eventId={eventId} />
    </ToastProvider>
  );
}
