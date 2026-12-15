"use client";

import { isPartyOpeningId } from "@/lib/party-openings-store";
import { DraftVouchersCard } from "@/components/reports/financial/fin-drafts-card";
import { NewOperationMenu, pickMenu } from "@/components/reports/financial/fin-dialogs";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  ExternalLink,
  FileText,
  Hash,
  Scale,
  Sigma,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tfr, type FinancialReportsKey } from "@/i18n/financial-reports";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { getCustomerById } from "@/lib/customers-store";
import { formatDateRangeLabel, isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import {
  buildAgingReport,
  buildPartyStatement,
  listPartyBalances,
  type FinCurrency,
  type PartyBalanceRow,
  type PartyKind,
  type PartyStatement,
  type PartyStatementLine,
} from "@/lib/financial-reports-hub";
import { formatCount, formatIsoDate } from "@/lib/format";
import { customerDetailsHref, purchaseInvoiceDetailsHref, salesInvoicesHref, supplierDetailsHref } from "@/lib/record-routes";
import { getSupplierById } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";

import { AgingDistribution } from "./aging-report-view";
import {
  CurrencySwitch,
  FinEmpty,
  FinReportFrame,
  FinTable,
  FiscalYearSelect,
  Money,
  PeriodLabel,
  SearchField,
  Segmented,
  money,
  partyName,
  partyStatementHref,
  useFinanceData,
  type FinKpi,
} from "./fin-shared";

const LINE_TONE: Record<PartyStatementLine["kind"], StatusTone> = {
  invoice: "sales",
  receipt: "finance",
  return: "pending",
  payment: "finance",
  credit: "pending",
};

function reportId(kind: PartyKind) {
  return kind === "customer" ? ("customer-statements" as const) : ("supplier-statements" as const);
}

/* ─────────────────────────── Index ─────────────────────────── */

export function PartyStatementsIndexView({ kind }: { kind: PartyKind }) {
  const { locale } = useLocale();
  const { ready, token } = useFinanceData();
  const [currency, setCurrency] = useState<FinCurrency>("EGP");
  const [filter, setFilter] = useState<"balance" | "all">("balance");
  const [query, setQuery] = useState("");
  const isCustomer = kind === "customer";

  const all = useMemo(
    () => (ready ? listPartyBalances(kind, currency) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, kind, currency, token],
  );
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((r) => {
      if (filter === "balance" && Math.abs(r.balance) < 0.005) return false;
      if (!q) return true;
      return `${r.code} ${r.nameEn} ${r.nameAr}`.toLowerCase().includes(q);
    });
  }, [all, filter, query]);

  const c = currency;
  const withBalance = all.filter((r) => Math.abs(r.balance) >= 0.005);
  const debits = all.reduce((s, r) => s + r.debits, 0);
  const credits = all.reduce((s, r) => s + r.credits, 0);
  const creditRows = all.filter((r) => r.balance < -0.005);
  const kpis: FinKpi[] = [
    {
      id: "parties",
      icon: Users,
      tone: "blue",
      label: tfr(locale, "fr.st.parties"),
      value: `${formatCount(withBalance.length, locale)} / ${formatCount(all.length, locale)}`,
      footer: tfr(locale, isCustomer ? "fr.st.customers" : "fr.st.suppliers"),
    },
    { id: "debits", icon: ArrowUpRight, tone: "purple", label: tfr(locale, "fr.st.debits"), value: money(debits, c, locale), footer: tfr(locale, "fr.st.kind.invoice") },
    {
      id: "credits",
      icon: ArrowDownLeft,
      tone: "green",
      label: tfr(locale, "fr.st.credits"),
      value: money(credits, c, locale),
      footer: tfr(locale, isCustomer ? "fr.st.custDebitHint" : "fr.st.suppDebitHint").split("·")[1]?.trim() ?? "",
    },
    {
      id: "net",
      icon: Scale,
      tone: "orange",
      label: tfr(locale, "fr.st.outstanding"),
      value: money(debits - credits, c, locale),
      footer: `${tfr(locale, "fr.st.creditBalances")}: ${formatCount(creditRows.length, locale)}`,
    },
  ];

  function getExportModel(): DocumentExportModel | null {
    if (!ready) return null;
    const today = todayIsoDate();
    return {
      documentId: `${kind.toUpperCase()}-BAL-${c}-${today}`,
      title: tfr(locale, isCustomer ? "fr.r.customerStatements" : "fr.r.supplierStatements"),
      subtitle: formatIsoDate(today, locale),
      kindLabel: tfr(locale, "fr.title"),
      locale,
      meta: [{ label: tfr(locale, "fr.currency"), value: c }],
      columns: [
        { key: "code", label: "#" },
        { key: "party", label: tfr(locale, "fr.st.col.party") },
        { key: "debits", label: tfr(locale, "fr.st.col.debits"), align: "end" },
        { key: "credits", label: tfr(locale, "fr.st.col.credits"), align: "end" },
        { key: "balance", label: tfr(locale, "fr.st.col.balance"), align: "end" },
        { key: "last", label: tfr(locale, "fr.st.col.last") },
      ],
      rows: rows.map((r) => ({
        cells: {
          code: r.code,
          party: partyName(r, locale),
          debits: money(r.debits, c, locale),
          credits: money(r.credits, c, locale),
          balance: money(r.balance, c, locale),
          last: r.lastActivity ? formatIsoDate(r.lastActivity, locale) : "—",
        },
      })),
      totals: [{ label: tfr(locale, "fr.st.outstanding"), value: money(debits - credits, c, locale) }],
      fileStem: `${kind}-statements-${c}-${today}`,
    };
  }

  return (
    <FinReportFrame
      report={reportId(kind)}
      subtitle={tfr(locale, isCustomer ? "fr.st.custDebitHint" : "fr.st.suppDebitHint")}
      actions={
        <>
          <CurrencySwitch value={currency} onChange={setCurrency} />
          <NewOperationMenu items={pickMenu([kind === "customer" ? "receipt" : "payment"])} />
          <DocumentExportMenu getModel={getExportModel} disabled={!ready} compact align="end" />
        </>
      }
      kpis={kpis}
    >
      <DashboardCard
        title={tfr(locale, isCustomer ? "fr.st.customers" : "fr.st.suppliers")}
        icon={<Users className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="relative z-[1] h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            <SearchField value={query} onChange={setQuery} className="basis-full sm:basis-auto" />
            <Segmented
              value={filter}
              onChange={setFilter}
              label={tfr(locale, "fr.st.withBalance")}
              options={[
                { id: "balance", label: tfr(locale, "fr.st.withBalance") },
                { id: "all", label: tfr(locale, "fr.all") },
              ]}
            />
          </div>
        }
      >
        <FinTable<PartyBalanceRow>
          rows={rows}
          rowKey={(r) => r.partyId}
          rowHref={(r) => partyStatementHref(kind, r.partyId)}
          rowLabel={(r) => `${r.code} — ${partyName(r, locale)}`}
          minWidth={820}
          empty={<FinEmpty icon={Users} message={all.length === 0 ? tfr(locale, "fr.empty") : tfr(locale, "fr.noMatch")} />}
          footer={{
            label: tfr(locale, "fr.total"),
            cells: {
              debits: <Money value={rows.reduce((s, r) => s + r.debits, 0)} currency={c} />,
              credits: <Money value={rows.reduce((s, r) => s + r.credits, 0)} currency={c} />,
              balance: <Money value={rows.reduce((s, r) => s + r.balance, 0)} currency={c} />,
            },
          }}
          columns={[
            {
              id: "party",
              header: tfr(locale, "fr.st.col.party"),
              mobile: "title",
              render: (r) => (
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[12px] font-bold text-[var(--am-blue-700)]" aria-hidden>
                    {partyName(r, locale).trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-[var(--am-text-primary)]">{partyName(r, locale)}</span>
                    <span className="block text-[11px] text-[var(--am-text-muted)] rtl:text-right" dir="ltr">
                      {r.code}
                    </span>
                  </span>
                </span>
              ),
            },
            {
              id: "status",
              header: tfr(locale, "fr.st.col.status"),
              mobile: "hidden",
              render: (r) => (
                <StatusBadge label={tfr(locale, r.status === "active" ? "fr.active" : "fr.inactive")} tone={r.status === "active" ? "approved" : "inventory"} />
              ),
            },
            { id: "docs", header: tfr(locale, "fr.st.col.docs"), align: "end", render: (r) => formatCount(r.documentCount, locale) },
            { id: "debits", header: tfr(locale, "fr.st.col.debits"), align: "end", render: (r) => <Money value={r.debits} currency={c} /> },
            { id: "credits", header: tfr(locale, "fr.st.col.credits"), align: "end", render: (r) => <Money value={r.credits} currency={c} className="text-[var(--am-success-600)]" /> },
            {
              id: "balance",
              header: tfr(locale, "fr.st.col.balance"),
              align: "end",
              mobile: "value",
              render: (r) => (
                <Money
                  value={r.balance}
                  currency={c}
                  className={cn("font-extrabold", r.balance < -0.005 ? "text-[var(--am-success-600)]" : r.balance > 0.005 ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-muted)]")}
                />
              ),
            },
            {
              id: "last",
              header: tfr(locale, "fr.st.col.last"),
              render: (r) => (
                <span className="whitespace-nowrap text-[var(--am-text-secondary)]" dir="ltr">
                  {r.lastActivity ? formatIsoDate(r.lastActivity, locale) : "—"}
                </span>
              ),
            },
          ]}
        />
      </DashboardCard>
    </FinReportFrame>
  );
}

/* ─────────────────────────── Statement detail ─────────────────────────── */

type StatementRow = PartyStatementLine | { id: "__opening"; kind: "opening"; date: string; balance: number };

function emptyStatement(kind: PartyKind, partyId: string, currency: FinCurrency): PartyStatement {
  return { kind, partyId, currency, opening: 0, debits: 0, credits: 0, closing: 0, lines: [], currencies: [], lastActivity: null };
}

export function PartyStatementView({ kind, partyId }: { kind: PartyKind; partyId: string }) {
  const { locale } = useLocale();
  const { ready, token } = useFinanceData();
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [currencyPick, setCurrency] = useState<FinCurrency | null>(null);
  const isCustomer = kind === "customer";
  const indexHref = isCustomer ? "/reports/financial/customer-statements" : "/reports/financial/supplier-statements";

  const party = useMemo(
    () => {
      if (!ready) return null;
      const p = isCustomer ? getCustomerById(partyId) : getSupplierById(partyId);
      return p ? { id: p.id, code: p.code, nameEn: p.nameEn, nameAr: p.nameAr, status: p.status } : null;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, isCustomer, partyId, token],
  );

  // Default to the party's first active currency; explicit pick wins.
  const probe = useMemo(
    () => (ready && party ? buildPartyStatement(kind, partyId, "USD") : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, party, kind, partyId, token],
  );
  const currency: FinCurrency = currencyPick ?? (probe && probe.currencies.length > 0 && !probe.currencies.includes("EGP") ? probe.currencies[0]! : "EGP");
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);

  const st = useMemo(
    () => (ready && party ? buildPartyStatement(kind, partyId, currency, { from, to }) : emptyStatement(kind, partyId, currency)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, party, kind, partyId, currency, from, to, token],
  );
  const aging = useMemo(
    () => {
      if (!ready || !party) return null;
      const full = buildAgingReport(isCustomer ? "ar" : "ap", todayIsoDate(), currency);
      const invoices = full.invoices.filter((i) => i.partyId === partyId);
      return buildAgingReport(isCustomer ? "ar" : "ap", full.asOf, currency, invoices);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, party, isCustomer, partyId, currency, token],
  );

  const c = currency;
  const name = party ? partyName(party, locale) : "";
  const rows: StatementRow[] = [{ id: "__opening", kind: "opening", date: from, balance: st.opening }, ...st.lines];
  const balanceTone = (v: number) => (v < -0.005 ? "text-[var(--am-success-600)]" : v > 0.005 ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-muted)]");

  const kpis: FinKpi[] = [
    { id: "opening", icon: Wallet, tone: "blue", label: tfr(locale, "fr.st.openingRow"), value: money(st.opening, c, locale), footer: <span dir="ltr">{formatIsoDate(from, locale)}</span> },
    { id: "debits", icon: ArrowUpRight, tone: "purple", label: tfr(locale, "fr.st.col.debits"), value: money(st.debits, c, locale), footer: <PeriodLabel period={period} /> },
    { id: "credits", icon: ArrowDownLeft, tone: "green", label: tfr(locale, "fr.st.col.credits"), value: money(st.credits, c, locale), footer: <PeriodLabel period={period} /> },
    {
      id: "closing",
      icon: Sigma,
      tone: st.closing < -0.005 ? "green" : "orange",
      label: tfr(locale, "fr.st.closingRow"),
      value: money(st.closing, c, locale),
      footer: st.closing < -0.005 ? tfr(locale, "fr.st.creditBal") : <span dir="ltr">{formatIsoDate(to, locale)}</span>,
    },
    { id: "docs", icon: Hash, tone: "blue", label: tfr(locale, "fr.documents"), value: formatCount(st.lines.length, locale), footer: tfr(locale, "fr.tr.movementsFoot") },
    {
      id: "last",
      icon: CalendarClock,
      tone: "purple",
      label: tfr(locale, "fr.st.lastFoot"),
      value: st.lastActivity ? formatIsoDate(st.lastActivity, locale) : "—",
      footer: st.lastActivity ? c : tfr(locale, "fr.st.noActivity"),
      valueTone: "neutral",
    },
  ];

  function getExportModel(): DocumentExportModel | null {
    if (!ready || !party) return null;
    return {
      documentId: `${party.code}-${c}-${to}`,
      title: `${tfr(locale, "fr.st.statement")} — ${name}`,
      subtitle: formatDateRangeLabel(period, locale),
      kindLabel: tfr(locale, isCustomer ? "fr.r.customerStatements" : "fr.r.supplierStatements"),
      locale,
      meta: [
        { label: "#", value: party.code },
        { label: tfr(locale, "fr.currency"), value: c },
        { label: tfr(locale, "fr.st.openingRow"), value: money(st.opening, c, locale) },
      ],
      columns: [
        { key: "date", label: tfr(locale, "fr.st.col.date") },
        { key: "doc", label: tfr(locale, "fr.st.col.document") },
        { key: "debit", label: tfr(locale, "fr.st.col.debit"), align: "end" },
        { key: "credit", label: tfr(locale, "fr.st.col.credit"), align: "end" },
        { key: "balance", label: tfr(locale, "fr.st.col.balance"), align: "end" },
      ],
      rows: [
        { cells: { date: formatIsoDate(from, locale), doc: tfr(locale, "fr.st.openingRow"), debit: "", credit: "", balance: money(st.opening, c, locale) } },
        ...st.lines.map((l) => ({
          cells: {
            date: formatIsoDate(l.date, locale),
            doc: locale === "ar" ? l.labelAr : l.labelEn,
            debit: l.debit ? money(l.debit, c, locale) : "",
            credit: l.credit ? money(l.credit, c, locale) : "",
            balance: money(l.balance, c, locale),
          },
        })),
      ],
      totals: [
        { label: tfr(locale, "fr.st.col.debits"), value: money(st.debits, c, locale) },
        { label: tfr(locale, "fr.st.col.credits"), value: money(st.credits, c, locale) },
        { label: tfr(locale, "fr.st.closingRow"), value: money(st.closing, c, locale) },
      ],
      notes: tfr(locale, isCustomer ? "fr.st.custDebitHint" : "fr.st.suppDebitHint"),
      fileStem: `statement-${party.code}-${c}-${to}`,
    };
  }

  if (ready && !party) {
    return (
      <FinReportFrame report={reportId(kind)} title={tfr(locale, "fr.st.statement")} backHref={indexHref} backLabel={tfr(locale, isCustomer ? "fr.r.customerStatements" : "fr.r.supplierStatements")}>
        <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
          <FinEmpty icon={UserRound} message={tfr(locale, "fr.st.notFound")} />
        </section>
      </FinReportFrame>
    );
  }

  return (
    <FinReportFrame
      report={reportId(kind)}
      title={name || " "}
      backHref={indexHref}
      backLabel={tfr(locale, isCustomer ? "fr.r.customerStatements" : "fr.r.supplierStatements")}
      subtitle={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {party ? (
            <span dir="ltr" className="font-bold text-white">
              {party.code}
            </span>
          ) : null}
          <span aria-hidden>·</span>
          <PeriodLabel period={period} />
        </span>
      }
      actions={
        <>
          <CurrencySwitch value={currency} onChange={setCurrency} />
          <FiscalYearSelect period={period} onPeriod={setPeriod} />
          <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
          {party ? <NewOperationMenu items={pickMenu([kind === "customer" ? "receipt" : "payment"], party.id)} /> : null}
          <DocumentExportMenu getModel={getExportModel} disabled={!ready || !party} compact align="end" />
        </>
      }
      kpis={kpis}
    >
      <div className="am-fin-split-grid relative z-[1]">
        <div className="min-w-0">
          <DashboardCard
            title={tfr(locale, "fr.st.statement")}
            icon={<FileText className="size-[18px]" aria-hidden />}
            headerTone="plain"
            className="h-auto min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-0"
            action={
              <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {tfr(locale, isCustomer ? "fr.st.custDebitHint" : "fr.st.suppDebitHint")}
              </span>
            }
          >
            <FinTable<StatementRow>
              rows={rows}
              rowKey={(r) => r.id}
              rowHref={(r) => (r.kind === "opening" ? null : r.href)}
              rowLabel={(r) => (r.kind === "opening" ? tfr(locale, "fr.st.openingRow") : locale === "ar" ? r.labelAr : r.labelEn)}
              pageSize={50}
              minWidth={720}
              footer={{
                label: tfr(locale, "fr.st.closingRow"),
                cells: {
                  debit: <Money value={st.debits} currency={c} />,
                  credit: <Money value={st.credits} currency={c} />,
                  balance: <Money value={st.closing} currency={c} className={balanceTone(st.closing)} />,
                },
              }}
              columns={[
                {
                  id: "date",
                  header: tfr(locale, "fr.st.col.date"),
                  mobile: "subtitle",
                  render: (r) => (
                    <span className="whitespace-nowrap text-[var(--am-text-secondary)]" dir="ltr">
                      {formatIsoDate(r.date, locale)}
                    </span>
                  ),
                },
                {
                  id: "doc",
                  header: tfr(locale, "fr.st.col.document"),
                  mobile: "title",
                  render: (r) =>
                    r.kind === "opening" ? (
                      <span className="font-bold italic text-[var(--am-text-secondary)]">{tfr(locale, "fr.st.openingRow")}</span>
                    ) : (
                      <span className="flex min-w-0 items-center gap-2">
                        <StatusBadge label={tfr(locale, `fr.st.kind.${r.kind}` as FinancialReportsKey)} tone={LINE_TONE[r.kind]} />
                        <span className={cn("truncate font-semibold", r.href ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-primary)]")} dir="auto">
                          {locale === "ar" ? r.labelAr : r.labelEn}
                        </span>
                      </span>
                    ),
                },
                {
                  id: "debit",
                  header: tfr(locale, "fr.st.col.debit"),
                  align: "end",
                  render: (r) => (r.kind !== "opening" && r.debit ? <Money value={r.debit} currency={c} className="text-[var(--am-text-primary)]" /> : <span className="text-[var(--am-text-muted)]">—</span>),
                },
                {
                  id: "credit",
                  header: tfr(locale, "fr.st.col.credit"),
                  align: "end",
                  render: (r) => (r.kind !== "opening" && r.credit ? <Money value={r.credit} currency={c} className="text-[var(--am-success-600)]" /> : <span className="text-[var(--am-text-muted)]">—</span>),
                },
                {
                  id: "balance",
                  header: tfr(locale, "fr.st.col.balance"),
                  align: "end",
                  mobile: "value",
                  render: (r) => <Money value={r.balance} currency={c} className={cn("font-bold", balanceTone(r.balance))} />,
                },
              ]}
            />
          </DashboardCard>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <DraftVouchersCard filter={{ partyType: kind, partyId }} />
          <DashboardCard
            title={tfr(locale, "fr.st.openAging")}
            icon={<Scale className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="h-auto min-h-0"
            bodyClassName="flex min-h-0 flex-col gap-3 p-3.5"
          >
            {!aging || aging.total === 0 ? (
              <FinEmpty icon={Scale} message={tfr(locale, "fr.st.noOpen")} className="py-6" />
            ) : (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{tfr(locale, "fr.ag.total")}</span>
                  <Money value={aging.total} currency={c} className="text-[17px] font-extrabold text-[var(--am-text-primary)]" />
                </div>
                <AgingDistribution report={aging} compact />
                <ul className="divide-y divide-[var(--am-border-default)] rounded-[10px] border border-[var(--am-border-default)]">
                  {aging.invoices.slice(0, 6).map((inv) => (
                    <li key={inv.invoiceId}>
                      <Link
                        href={
                          isPartyOpeningId(inv.invoiceId)
                            ? isCustomer ? customerDetailsHref(partyId) : supplierDetailsHref(partyId)
                            : isCustomer ? salesInvoicesHref({ highlight: inv.invoiceId }) : purchaseInvoiceDetailsHref(inv.invoiceId)
                        }
                        className="am-record-row flex items-center justify-between gap-2 px-3 py-2 text-[12px] outline-none am-transition-colors hover:bg-[var(--am-surface-page)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--am-blue-700)]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-mono font-bold text-[var(--am-blue-700)] rtl:text-right" dir="ltr">
                            {inv.invoiceNumber}
                          </span>
                          <span className="block text-[10.5px] text-[var(--am-text-muted)]">
                            <span dir="ltr">{formatIsoDate(inv.referenceDate, locale)}</span> · {formatCount(inv.daysPast, locale)} {tfr(locale, "fr.ag.col.days")}
                          </span>
                        </span>
                        <Money value={inv.outstanding} currency={c} className="shrink-0 font-bold text-[var(--am-text-primary)]" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </DashboardCard>
          {party ? (
            <Link
              href={isCustomer ? customerDetailsHref(party.id) : supplierDetailsHref(party.id)}
              className="am-btn am-btn--secondary am-focus-ring justify-center"
            >
              <ExternalLink className="size-4" aria-hidden />
              {tfr(locale, "fr.st.profile")}
            </Link>
          ) : null}
        </div>
      </div>
    </FinReportFrame>
  );
}
