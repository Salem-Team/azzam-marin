"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { Ban, CheckCircle2, CircleDot, FileText, HandCoins, History, Pencil, Send, Trash2, Wallet } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ExpenseFormDialog } from "@/components/expenses/expense-form-dialog";
import {
  accountName,
  BannerBackLink,
  FinanceBanner,
  FinanceHome,
  FinanceSectionNav,
  HUB_NUM,
  HUB_TD,
  HUB_TH,
  HUB_THEAD,
  HubEmpty,
  HubNotice,
} from "@/components/finance/finance-hub-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { expenseErrorMessage, tex } from "@/i18n/expenses-hub";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import {
  deleteExpenseDraft,
  expenseFundingShortfall,
  getExpenseById,
  postExpense,
  useExpenses,
  useExpenseTypes,
  voidExpense,
} from "@/lib/expenses-store";
import { listTreasuryAccounts, treasuryAccountHref } from "@/lib/finance-hub";
import { formatDateTime, formatIsoDate, formatMoneyExact } from "@/lib/format";
import { createSubmitLock } from "@/lib/submit-lock";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

const DANGER_BTN =
  "am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)]";

const STATUS_TONE = { draft: "pending", posted: "approved", void: "out" } as const;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2">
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
  const router = useRouter();
  const mounted = useClientMounted();
  const expenses = useExpenses();
  const types = useExpenseTypes();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const lock = useRef(createSubmitLock());
  const [confirm, setConfirm] = useState<"void" | "delete" | null>(null);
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

  const expense = getExpenseById(id) ?? expenses.find((x) => x.number === id);
  if (!expense) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false}>
          <HubEmpty
            icon={HandCoins}
            message={tex(locale, "ex.notFound")}
            action={
              <Link href="/expenses" className="am-btn am-btn--primary am-focus-ring">
                {tex(locale, "ex.back")}
              </Link>
            }
          />
        </PageSurface>
      </PageFrame>
    );
  }

  const e = expense;
  const type = types.find((t) => t.id === e.expenseTypeId);
  const typeLabel = type ? (locale === "ar" ? type.nameAr : type.nameEn) : "—";
  const account = e.cashboxId ? cashboxes.find((c) => c.id === e.cashboxId) : banks.find((b) => b.id === e.bankAccountId);
  const treasury = listTreasuryAccounts();
  const accountRow = treasury.find((a) => a.id === (e.cashboxId ?? e.bankAccountId));
  const movements = treasury
    .flatMap((a) => a.movements.filter((mv) => mv.referenceId === e.id).map((mv) => ({ mv, a })))
    .sort((x, y) => x.mv.at.localeCompare(y.mv.at));
  const m = (x: number) => formatMoneyExact(x, e.currency, locale);
  const shortfall = e.status === "draft" ? expenseFundingShortfall(e) : 0;

  function run(action: () => void, okKey: "ex.posted" | "ex.voided" | "ex.deleted") {
    if (!lock.current.tryAcquire()) return;
    try {
      action();
      toast.push(tex(locale, okKey), "success");
      if (okKey === "ex.deleted") router.push("/expenses");
    } catch (err) {
      toast.push(expenseErrorMessage(locale, err), "error");
    } finally {
      lock.current.release();
      setConfirm(null);
    }
  }

  const timeline = [
    { id: "created", label: tex(locale, "ex.d.created"), at: e.createdAt, tone: "text-[var(--am-blue-700)]", Icon: CircleDot },
    { id: "posted", label: tex(locale, "ex.d.postedAt"), at: e.postedAt, tone: "text-[var(--am-success-600)]", Icon: CheckCircle2 },
    { id: "voided", label: tex(locale, "ex.d.voidedAt"), at: e.voidedAt, tone: "text-[var(--am-danger-600)]", Icon: Ban },
  ];

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={HandCoins}
          eyebrow={<BannerBackLink href="/expenses" label={tex(locale, "ex.back")} />}
          title={<span dir="ltr">{e.number}</span>}
          subtitle={
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{typeLabel}</span>
              <span aria-hidden>·</span>
              <span dir="ltr">{formatIsoDate(e.documentDate, locale)}</span>
            </span>
          }
          actions={
            <>
              <StatusBadge tone={STATUS_TONE[e.status]} label={tex(locale, `ex.status.${e.status}`)} />
              {e.status === "draft" ? (
                <>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("delete")}>
                    <Trash2 className="size-4" aria-hidden />
                    <span className="hidden sm:inline">{tex(locale, "ex.d.delete")}</span>
                  </button>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditOpen(true)}>
                    <Pencil className="size-4" aria-hidden />
                    {tex(locale, "ex.d.edit")}
                  </button>
                  <button
                    type="button"
                    className={BANNER_BUTTON_CLASS}
                    onClick={() => run(() => postExpense(e.id), "ex.posted")}
                    disabled={shortfall > 0.009}
                  >
                    <Send className="size-4" aria-hidden />
                    {tex(locale, "ex.d.post")}
                  </button>
                </>
              ) : null}
              {e.status === "posted" ? (
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("void")}>
                  <Ban className="size-4" aria-hidden />
                  {tex(locale, "ex.d.void")}
                </button>
              ) : null}
            </>
          }
        />
      </div>

      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />

        {shortfall > 0.009 ? (
          <HubNotice>
            {tex(locale, "ex.d.blockedFunds")} (<span dir="ltr">{m(shortfall)}</span>)
          </HubNotice>
        ) : null}

        <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <DashboardCard
            title={tex(locale, "ex.d.details")}
            icon={<FileText className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
          >
            <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[color-mix(in_srgb,var(--am-warning-600)_10%,var(--am-surface-raised))] px-4 py-3">
              <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{tex(locale, "ex.col.amount")}</span>
              <span
                className={cn("text-[22px] font-extrabold tabular-nums text-[var(--am-text-primary)]", e.status === "void" && "line-through opacity-60")}
                dir="ltr"
              >
                {m(e.amount)}
              </span>
            </div>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Row label={tex(locale, "ex.col.type")}>{typeLabel}</Row>
              <Row label={tex(locale, "ex.col.account")}>
                {account && accountRow ? (
                  <Link href={treasuryAccountHref(accountRow)} className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
                    <span dir="ltr">{account.code}</span> · {accountName(account, locale)}
                  </Link>
                ) : (
                  "—"
                )}
              </Row>
              <Row label={tex(locale, "ex.col.date")}>
                <span dir="ltr">{formatIsoDate(e.documentDate, locale)}</span>
              </Row>
              <Row label={tex(locale, "ex.col.payee")}>{e.payee || "—"}</Row>
              {e.notes ? (
                <div className="sm:col-span-2">
                  <Row label={tex(locale, "ex.form.notes")}>
                    <span className="whitespace-pre-wrap font-medium">{e.notes}</span>
                  </Row>
                </div>
              ) : null}
            </dl>
          </DashboardCard>

          <DashboardCard
            title={tex(locale, "ex.d.timeline")}
            icon={<History className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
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

        <DashboardCard
          title={tex(locale, "ex.d.effect")}
          icon={<Wallet className="size-3.5" aria-hidden />}
          headerTone="plain"
          className="h-auto min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        >
          {movements.length === 0 ? (
            <HubEmpty icon={Wallet} message={tex(locale, "ex.d.effectEmpty")} compact />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-[12.5px]">
                <thead className={HUB_THEAD}>
                  <tr>
                    <th className={HUB_TH}>{tex(locale, "ex.d.movementDate")}</th>
                    <th className={HUB_TH}>{tex(locale, "ex.col.account")}</th>
                    <th className={HUB_TH}>{tex(locale, "ex.d.movementNote")}</th>
                    <th className={cn(HUB_TH, "text-end")}>{tex(locale, "ex.col.amount")}</th>
                    <th className={cn(HUB_TH, "text-end")}>{tex(locale, "ex.d.balance")}</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map(({ mv, a }) => (
                    <tr key={mv.id} className="border-t border-[var(--am-border-default)]">
                      <td className={cn(HUB_TD, "whitespace-nowrap text-[var(--am-text-secondary)]")} dir="ltr">
                        {formatDateTime(mv.at, locale)}
                      </td>
                      <td className={HUB_TD}>
                        <Link href={treasuryAccountHref(a)} className="am-focus-ring font-semibold text-[var(--am-blue-700)] hover:underline">
                          <span dir="ltr">{a.code}</span> · {accountName(a, locale)}
                        </Link>
                      </td>
                      <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>
                        {locale === "ar" ? mv.noteAr || mv.noteEn : mv.noteEn || mv.noteAr}
                      </td>
                      <td
                        className={cn(HUB_NUM, "font-bold", mv.amount < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]")}
                        dir="ltr"
                      >
                        {mv.amount > 0 ? "+" : ""}
                        {formatMoneyExact(mv.amount, a.currency, locale)}
                      </td>
                      <td className={HUB_NUM} dir="ltr">
                        {formatMoneyExact(mv.balanceAfter, a.currency, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DashboardCard>
      </div>

      <ModalDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        size="md"
        title={tex(locale, confirm === "delete" ? "ex.d.deleteTitle" : "ex.d.voidTitle")}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirm(null)}>
              {tex(locale, "ex.cancel")}
            </button>
            <button
              type="button"
              className={DANGER_BTN}
              onClick={() =>
                confirm === "delete" ? run(() => deleteExpenseDraft(e.id), "ex.deleted") : run(() => voidExpense(e.id), "ex.voided")
              }
            >
              {tex(locale, confirm === "delete" ? "ex.d.delete" : "ex.d.void")}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-2 text-[13px]">
          <p className="font-bold text-[var(--am-text-primary)]" dir="ltr">
            {e.number} · {m(e.amount)}
          </p>
          <p className="leading-relaxed text-[var(--am-text-secondary)]">
            {tex(locale, confirm === "delete" ? "ex.d.deleteBody" : "ex.d.voidBody")}
          </p>
        </div>
      </ModalDialog>

      <ExpenseFormDialog open={editOpen} onClose={() => setEditOpen(false)} editing={e} />
    </FinanceHome>
  );
}

export function ExpenseDetails({ id }: { id: string }) {
  return (
    <ToastProvider>
      <Details id={id} />
    </ToastProvider>
  );
}
