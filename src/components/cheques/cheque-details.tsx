"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import {
  Ban,
  CheckCircle2,
  CircleDot,
  FileText,
  History,
  Landmark,
  Pencil,
  Scale,
  Undo2,
  XCircle,
} from "lucide-react";

import { EntitySelect } from "@/components/forms/entity-select";
import { ChequeFormDialog } from "@/components/cheques/cheque-form-dialog";
import { CHEQUE_STATUS_TONE } from "@/components/cheques/cheques-workspace";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  BannerBackLink,
  FinanceBanner,
  FinanceHome,
  FinanceSectionNav,
  HUB_INPUT,
  HubEmpty,
  accountName,
} from "@/components/finance/finance-hub-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { chequeErrorMessage, tcq, type ChequesKey } from "@/i18n/cheques";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import {
  bounceCheque,
  cancelCheque,
  chequeDaysToDue,
  clearCheque,
  collectCheque,
  depositCheque,
  getChequeById,
  isChequeOpen,
  useCheques,
} from "@/lib/cheques-store";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { formatCount, formatDateTime, formatIsoDate, formatMoneyExact } from "@/lib/format";
import { bankAccountDetailsHref, customerDetailsHref, supplierDetailsHref } from "@/lib/record-routes";
import { createSubmitLock } from "@/lib/submit-lock";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

const DANGER_BTN =
  "am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)]";

type Action = "deposit" | "collect" | "bounce" | "clear" | "cancel";

function Row({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2", className)}>
      <dt className="text-[11px] font-semibold text-[var(--am-text-muted)]">{label}</dt>
      <dd className="min-w-0 text-[13px] font-bold text-[var(--am-text-primary)]">{children}</dd>
    </div>
  );
}

function Details({ id }: { id: string }) {
  // Reads module stores during render — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  useCheques();
  const customers = useCustomers();
  const suppliers = useSuppliers();
  const banks = useBankAccounts();
  const lock = useRef(createSubmitLock());
  const [action, setAction] = useState<Action | null>(null);
  const [actionDate, setActionDate] = useState(todayIsoDate());
  const [depositBank, setDepositBank] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  if (!mounted) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false} className="min-h-[240px] animate-pulse" aria-hidden>
          <span className="sr-only">Loading</span>
        </PageSurface>
      </PageFrame>
    );
  }

  const c = getChequeById(id);
  if (!c) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false}>
          <HubEmpty
            icon={FileText}
            message={tcq(locale, "cq.notFound")}
            action={
              <Link href="/cheques" className="am-btn am-btn--primary am-focus-ring">
                {tcq(locale, "cq.back")}
              </Link>
            }
          />
        </PageSurface>
      </PageFrame>
    );
  }

  const received = c.direction === "received";
  const party = received ? customers.find((x) => x.id === c.partyId) : suppliers.find((x) => x.id === c.partyId);
  const partyName = party ? (locale === "ar" ? party.nameAr : party.nameEn) : c.partyId;
  const partyHref = received ? customerDetailsHref(c.partyId, { tab: "statement" }) : supplierDetailsHref(c.partyId, { tab: "statement" });
  const bank = c.bankAccountId ? banks.find((b) => b.id === c.bankAccountId) : undefined;
  const m = (x: number) => formatMoneyExact(x, c.currency, locale);
  const bankOptions = banks.filter((b) => b.status === "active" && b.currency === c.currency);
  const daysToDue = chequeDaysToDue(c);

  function openAction(a: Action) {
    setActionError(null);
    setActionDate(todayIsoDate());
    setDepositBank(c?.bankAccountId ?? "");
    setAction(a);
  }

  function runAction() {
    if (!c || !action || !lock.current.tryAcquire()) return;
    try {
      if (action === "deposit") depositCheque(c.id, depositBank);
      else if (action === "collect") collectCheque(c.id, actionDate);
      else if (action === "bounce") bounceCheque(c.id, actionDate);
      else if (action === "clear") clearCheque(c.id, actionDate);
      else cancelCheque(c.id, actionDate);
      toast.push(tcq(locale, `cq.done.${action}` as ChequesKey), "success");
      setAction(null);
    } catch (err) {
      setActionError(chequeErrorMessage(locale, err));
    } finally {
      lock.current.release();
    }
  }

  const timeline = received
    ? [
        { id: "rec", label: tcq(locale, "cq.d.recorded"), at: c.createdAt, tone: "text-[var(--am-blue-700)]", Icon: CircleDot },
        { id: "dep", label: tcq(locale, "cq.d.depositedAt"), at: c.depositedAt, tone: "text-[var(--am-blue-700)]", Icon: Landmark },
        c.status === "bounced"
          ? { id: "bnc", label: tcq(locale, "cq.d.bouncedAt"), at: c.closedAt, tone: "text-[var(--am-danger-600)]", Icon: Undo2 }
          : { id: "col", label: tcq(locale, "cq.d.collectedAt"), at: c.closedAt, tone: "text-[var(--am-success-600)]", Icon: CheckCircle2 },
      ]
    : [
        { id: "rec", label: tcq(locale, "cq.d.recorded"), at: c.createdAt, tone: "text-[var(--am-blue-700)]", Icon: CircleDot },
        c.status === "cancelled"
          ? { id: "can", label: tcq(locale, "cq.d.cancelledAt"), at: c.closedAt, tone: "text-[var(--am-danger-600)]", Icon: XCircle }
          : { id: "clr", label: tcq(locale, "cq.d.clearedAt"), at: c.closedAt, tone: "text-[var(--am-success-600)]", Icon: CheckCircle2 },
      ];

  const confirmKey: Record<Exclude<Action, "deposit">, ChequesKey> = {
    collect: "cq.d.confirm.collect",
    bounce: "cq.d.confirm.bounce",
    clear: "cq.d.confirm.clear",
    cancel: "cq.d.confirm.cancel",
  };
  const actionLabel: Record<Action, ChequesKey> = {
    deposit: "cq.d.depositTitle",
    collect: "cq.d.collect",
    bounce: "cq.d.bounce",
    clear: "cq.d.clear",
    cancel: "cq.d.cancelCheque",
  };

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={FileText}
          eyebrow={<BannerBackLink href="/cheques" label={tcq(locale, "cq.back")} />}
          title={<span dir="ltr">{c.chequeNumber}</span>}
          subtitle={
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{tcq(locale, `cq.dir.${c.direction}`)}</span>
              <span aria-hidden>·</span>
              <span dir="ltr">{c.number}</span>
              <span aria-hidden>·</span>
              <span>{partyName}</span>
            </span>
          }
          actions={
            <>
              <StatusBadge tone={CHEQUE_STATUS_TONE[c.status]} label={tcq(locale, `cq.status.${c.status}`)} />
              {c.status === "received" || c.status === "issued" ? (
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditOpen(true)}>
                  <Pencil className="size-4" aria-hidden />
                  {tcq(locale, "cq.d.edit")}
                </button>
              ) : null}
              {c.status === "received" || c.status === "deposited" ? (
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => openAction("bounce")}>
                  <Undo2 className="size-4" aria-hidden />
                  {tcq(locale, "cq.d.bounce")}
                </button>
              ) : null}
              {c.status === "received" ? (
                <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => openAction("deposit")}>
                  <Landmark className="size-4" aria-hidden />
                  {tcq(locale, "cq.d.deposit")}
                </button>
              ) : null}
              {c.status === "deposited" ? (
                <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => openAction("collect")}>
                  <CheckCircle2 className="size-4" aria-hidden />
                  {tcq(locale, "cq.d.collect")}
                </button>
              ) : null}
              {c.status === "issued" ? (
                <>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => openAction("cancel")}>
                    <Ban className="size-4" aria-hidden />
                    {tcq(locale, "cq.d.cancelCheque")}
                  </button>
                  <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => openAction("clear")}>
                    <CheckCircle2 className="size-4" aria-hidden />
                    {tcq(locale, "cq.d.clear")}
                  </button>
                </>
              ) : null}
            </>
          }
        />
      </div>

      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />

        <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <DashboardCard
            title={tcq(locale, "cq.d.details")}
            icon={<FileText className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
          >
            <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] px-4 py-3">
              <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{tcq(locale, "cq.col.amount")}</span>
              <span
                className={cn(
                  "text-[22px] font-extrabold tabular-nums text-[var(--am-text-primary)]",
                  (c.status === "bounced" || c.status === "cancelled") && "line-through opacity-60",
                )}
                dir="ltr"
              >
                {m(c.amount)}
              </span>
            </div>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Row label={tcq(locale, "cq.d.party")}>
                <Link href={partyHref} className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
                  {party ? <span dir="ltr">{party.code}</span> : null} {party ? "·" : null} {partyName}
                </Link>
              </Row>
              <Row label={tcq(locale, "cq.col.cheque")}>
                <span className="font-mono" dir="ltr">
                  {c.chequeNumber}
                </span>
              </Row>
              {received ? <Row label={tcq(locale, "cq.d.drawerBank")}>{c.drawerBank || "—"}</Row> : null}
              <Row label={tcq(locale, "cq.d.ourBank")}>
                {bank ? (
                  <Link href={bankAccountDetailsHref(bank.id)} className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
                    <span dir="ltr">{bank.code}</span> · {accountName(bank, locale)}
                  </Link>
                ) : (
                  "—"
                )}
              </Row>
              <Row label={tcq(locale, "cq.d.issueDate")}>
                <span dir="ltr">{formatIsoDate(c.issueDate, locale)}</span>
              </Row>
              <Row label={tcq(locale, "cq.d.dueDate")}>
                <span dir="ltr">{formatIsoDate(c.dueDate, locale)}</span>
                {isChequeOpen(c) ? (
                  <span
                    className={cn(
                      "ms-2 text-[11.5px] font-semibold",
                      daysToDue < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]",
                    )}
                  >
                    {daysToDue < 0
                      ? tcq(locale, "cq.pastDue", { n: formatCount(-daysToDue, locale) })
                      : daysToDue === 0
                        ? tcq(locale, "cq.dueToday")
                        : tcq(locale, "cq.dueIn", { n: formatCount(daysToDue, locale) })}
                  </span>
                ) : null}
              </Row>
              <Row label={tcq(locale, "cq.d.documentDate")}>
                <span dir="ltr">{formatIsoDate(c.documentDate, locale)}</span>
              </Row>
              {c.closedOn ? (
                <Row label={tcq(locale, "cq.d.closedOn")}>
                  <span dir="ltr">{formatIsoDate(c.closedOn, locale)}</span>
                </Row>
              ) : null}
              {c.notes ? (
                <Row label={tcq(locale, "cq.d.notes")} className="sm:col-span-2">
                  <span className="whitespace-pre-wrap font-medium">{c.notes}</span>
                </Row>
              ) : null}
            </dl>
          </DashboardCard>

          <div className="flex min-w-0 flex-col gap-3">
            <DashboardCard
              title={tcq(locale, "cq.d.effect")}
              icon={<Scale className="size-3.5" aria-hidden />}
              headerTone="tab"
              className="h-auto min-h-0"
              bodyClassName="flex min-h-0 flex-col gap-2.5 p-3"
            >
              <p className="text-[12.5px] leading-relaxed text-[var(--am-text-secondary)]">
                {tcq(locale, `cq.d.effect.${c.status}` as ChequesKey)}
              </p>
              <Link href={partyHref} className="am-btn am-btn--secondary am-focus-ring self-start">
                {tcq(locale, "cq.d.openStatement")}
              </Link>
            </DashboardCard>

            <DashboardCard
              title={tcq(locale, "cq.d.timeline")}
              icon={<History className="size-3.5" aria-hidden />}
              headerTone="tab"
              className="min-h-0 flex-1"
              bodyClassName="flex min-h-0 flex-1 flex-col p-3"
            >
              <ol className="flex flex-col gap-3">
                {timeline.map(({ id: tid, label, at, tone, Icon }) => (
                  <li key={tid} className={cn("flex items-start gap-2.5", !at && "opacity-45")}>
                    <Icon className={cn("mt-0.5 size-[18px] shrink-0", tone)} aria-hidden />
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{label}</p>
                      <p className="text-[11.5px] text-[var(--am-text-muted)]" dir="ltr">
                        {at ? formatDateTime(at, locale) : "—"}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </DashboardCard>
          </div>
        </div>
      </div>

      <ModalDialog
        open={action !== null}
        onClose={() => setAction(null)}
        size="md"
        title={action ? tcq(locale, actionLabel[action]) : ""}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setAction(null)}>
              {tcq(locale, "cq.cancel")}
            </button>
            <button
              type="button"
              className={action === "bounce" || action === "cancel" ? DANGER_BTN : "am-btn am-btn--primary am-focus-ring"}
              onClick={runAction}
              disabled={action === "deposit" && !depositBank}
            >
              {action ? tcq(locale, actionLabel[action]) : ""}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-[13px]">
          <p className="font-bold text-[var(--am-text-primary)]" dir="ltr">
            {c.chequeNumber} · {m(c.amount)}
          </p>
          {action === "deposit" ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{tcq(locale, "cq.form.ourBank")}</span>
              <EntitySelect
                quickCreate="bank"
                quickCreateCurrency={c.currency}
                value={depositBank}
                onChange={setDepositBank}
                options={bankOptions.map((b) => ({
                  id: b.id,
                  label: accountName(b, locale),
                  secondary: b.code,
                  keywords: `${b.code} ${b.nameEn} ${b.nameAr}`,
                }))}
                label={tcq(locale, "cq.form.ourBank")}
                placeholder="—"
                searchPlaceholder={tcq(locale, "cq.form.ourBank")}
              />
              {bankOptions.length === 0 ? <span className="text-[11px] text-[var(--am-text-muted)]">{tcq(locale, "cq.form.noBanks")}</span> : null}
            </div>
          ) : action ? (
            <>
              <p className="leading-relaxed text-[var(--am-text-secondary)]">{tcq(locale, confirmKey[action])}</p>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{tcq(locale, "cq.d.on")}</span>
                <input type="date" dir="ltr" className={HUB_INPUT} value={actionDate} onChange={(e) => setActionDate(e.target.value)} />
              </label>
            </>
          ) : null}
          {actionError ? (
            <p role="alert" className="text-[12px] font-semibold text-[var(--am-danger-600)]">
              {actionError}
            </p>
          ) : null}
        </div>
      </ModalDialog>

      <ChequeFormDialog open={editOpen} direction={c.direction} onClose={() => setEditOpen(false)} editing={c} />
    </FinanceHome>
  );
}

export function ChequeDetails({ id }: { id: string }) {
  return (
    <ToastProvider>
      <Details id={id} />
    </ToastProvider>
  );
}
