"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Archive,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarRange,
  FileText,
  Hash,
  Layers,
  Package,
  Receipt,
  Scale,
  ShoppingCart,
  TrendingUp,
  Truck,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tfr } from "@/i18n/financial-reports";
import { legacyKindLabel, tla, type LegacyArchiveKey } from "@/i18n/legacy-archive";
import { isoDateString, normalizeRange, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate } from "@/lib/format";
import {
  LEGACY_DOC_KINDS,
  legacyDocHref,
  legacyKindForMovement,
  legacyStatementHref,
  type LegacyCashRow,
  type LegacyDoc,
  type LegacyDocKind,
  type LegacyDocLine,
  type LegacyExpenseRow,
  type LegacyLedgerRow,
  type LegacyMoveRow,
  type LegacyNetWorthRow,
  type LegacyPage,
  type LegacyParty,
  type LegacyPartyKind,
  type LegacySummary,
  type LegacyTransferRow,
} from "@/lib/legacy-archive";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

import {
  FinEmpty,
  FinReportFrame,
  FinTable,
  Money,
  SearchField,
  Segmented,
  SelectField,
  money,
  useCashVisible,
  type FinColumn,
  type FinKpi,
} from "./fin-shared";

/* CR-LEGACY-ARCHIVE-01 — read-only Quick Systems history. Every amount is EGP. */
const EGP = "EGP" as const;
const PAGE = 100;

/* ───────────────────────────── data ───────────────────────────── */

type Load<T> = { status: "loading" } | { status: "ready"; data: T } | { status: "unavailable" | "notFound" | "error" };

function archiveUrl(params: Record<string, string | number | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") p.set(k, String(v));
  return `/api/legacy-archive?${p.toString()}`;
}

async function fetchArchive<T>(url: string, signal?: AbortSignal): Promise<Load<T>> {
  try {
    const res = await fetch(url, { cache: "no-store", signal });
    if (res.status === 404) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      return { status: body?.error === "not-found" ? "notFound" : "unavailable" };
    }
    if (!res.ok) return { status: "error" };
    return { status: "ready", data: (await res.json()) as T };
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    return { status: "error" };
  }
}

/** GET one archive resource; re-fetches when the URL changes. */
function useArchive<T>(url: string): Load<T> {
  const [state, setState] = useState<{ url: string; load: Load<T> } | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    fetchArchive<T>(url, ctrl.signal).then(
      (load) => setState({ url, load }),
      () => undefined,
    );
    return () => ctrl.abort();
  }, [url]);
  return state && state.url === url ? state.load : { status: "loading" };
}

/** A paged list: first page from `url`, "load more" appends the next ones. */
function useArchivePages<T>(url: string): { load: Load<LegacyPage<T>>; more: () => void; busy: boolean } {
  const first = useArchive<LegacyPage<T>>(url);
  const [extra, setExtra] = useState<{ url: string; rows: T[] }>({ url, rows: [] });
  const [busy, setBusy] = useState(false);
  const rowsExtra = extra.url === url ? extra.rows : [];
  if (first.status !== "ready") return { load: first, more: () => undefined, busy: false };
  const page = first.data;
  const rows = [...page.rows, ...rowsExtra];
  const more = () => {
    if (busy || rows.length >= page.total) return;
    setBusy(true);
    void fetchArchive<LegacyPage<T>>(`${url}&offset=${rows.length}`).then((next) => {
      setBusy(false);
      if (next.status === "ready") setExtra({ url, rows: [...rowsExtra, ...next.data.rows] });
    });
  };
  return { load: { status: "ready", data: { ...page, rows } }, more, busy };
}

function LoadState({ load, icon = Archive }: { load: Load<unknown>; icon?: typeof Archive }) {
  const { locale } = useLocale();
  const key: LegacyArchiveKey =
    load.status === "loading"
      ? "la.loading"
      : load.status === "unavailable"
        ? "la.unavailable"
        : load.status === "notFound"
          ? "la.notFound"
          : "la.loadError";
  return <FinEmpty icon={icon} message={tla(locale, key)} />;
}

function LoadMore({ shown, total, busy, onMore }: { shown: number; total: number; busy: boolean; onMore: () => void }) {
  const { locale } = useLocale();
  if (shown >= total) return null;
  return (
    <div className="flex items-center justify-center border-t border-[var(--am-border-default)] px-3 py-2.5">
      <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={onMore} disabled={busy}>
        {tla(locale, busy ? "la.loading" : "la.loadMore")}
        <span className="text-[var(--am-text-muted)]" dir="ltr">
          ({shown}/{total})
        </span>
      </button>
    </div>
  );
}

const dash = (v: string | null | undefined) => (v && v.trim() ? v : "—");
const day = (iso: string | null, locale: Locale) => (iso ? formatIsoDate(iso, locale) : "—");

/* ───────────────────────────── index ───────────────────────────── */

type Tab = "docs" | "customers" | "suppliers" | "moves" | "cash" | "transfers" | "expenses" | "networth";
const TABS: readonly Tab[] = ["docs", "customers", "suppliers", "moves", "cash", "transfers", "expenses", "networth"];
/** Tabs that reveal cash positions — hidden from roles that may not see cash. */
const CASH_TABS: readonly Tab[] = ["cash", "transfers", "networth"];

/** Whole archive by default — the history starts long before this year. */
function allTime(): DateRangeValue {
  const { start, end } = normalizeRange(new Date(2000, 0, 1), new Date());
  return { preset: "custom", start, end };
}

export function LegacyArchiveView() {
  const { locale } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const cashVisible = useCashVisible();
  const tabs = TABS.filter((t) => cashVisible || !CASH_TABS.includes(t));
  const requested = params.get("tab") as Tab | null;
  const tab: Tab = requested && tabs.includes(requested) ? requested : "docs";
  const [period, setPeriod] = useState<DateRangeValue>(allTime);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"" | LegacyDocKind>("");
  const [transferKind, setTransferKind] = useState<"" | "cashbox" | "partner">("");
  const summary = useArchive<LegacySummary>(archiveUrl({ view: "summary" }));

  const setTab = (next: Tab) => {
    setQuery("");
    router.replace(`${pathname}?tab=${next}`, { scroll: false });
  };

  const s = summary.status === "ready" ? summary.data : null;
  const kpis: FinKpi[] | undefined = s
    ? [
        { id: "sales", icon: ShoppingCart, tone: "green", label: tla(locale, "la.kpi.sales"), value: formatCount(s.counts.sale ?? 0, locale) },
        { id: "purchases", icon: Truck, tone: "orange", label: tla(locale, "la.kpi.purchases"), value: formatCount(s.counts.purchase ?? 0, locale) },
        { id: "ledger", icon: Users, tone: "purple", label: tla(locale, "la.kpi.ledger"), value: formatCount(s.counts.ledger ?? 0, locale) },
        {
          id: "period",
          icon: CalendarRange,
          tone: "blue",
          label: tla(locale, "la.kpi.period"),
          value: `${s.firstDate?.slice(0, 4) ?? "—"} – ${s.lastDate?.slice(0, 4) ?? "—"}`,
          footer: s.lastDate ? formatIsoDate(s.lastDate, locale) : undefined,
        },
      ]
    : undefined;

  const dated = tab !== "customers" && tab !== "suppliers";
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);

  return (
    <FinReportFrame
      report="legacy-archive"
      title={tla(locale, "la.title")}
      subtitle={tla(locale, "la.readOnly")}
      actions={dated && summary.status === "ready" ? <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" /> : null}
      kpis={kpis}
    >
      {summary.status !== "ready" ? (
        <DashboardCard title={tla(locale, "la.title")} icon={<Archive className="size-[18px]" aria-hidden />} headerTone="plain" className="relative z-[1] h-auto min-h-0">
          <LoadState load={summary} />
        </DashboardCard>
      ) : (
        <DashboardCard
          title={tla(locale, `la.tab.${tab}`)}
          icon={<Archive className="size-[18px]" aria-hidden />}
          headerTone="plain"
          className="relative z-[1] h-auto min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          action={
            <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
              <Segmented
                value={tab}
                onChange={setTab}
                label={tla(locale, "la.title")}
                options={tabs.map((t) => ({ id: t, label: tla(locale, `la.tab.${t}`) }))}
                className="max-w-full overflow-x-auto"
              />
              {tab === "docs" ? (
                <SelectField
                  value={kind}
                  onChange={(v) => setKind(v as "" | LegacyDocKind)}
                  label={tla(locale, "la.col.type")}
                  options={[
                    { id: "", label: tla(locale, "la.kind.all") },
                    ...LEGACY_DOC_KINDS.map((k) => ({ id: k, label: legacyKindLabel(k, locale) })),
                  ]}
                  className="w-[10.5rem]"
                />
              ) : null}
              {tab === "transfers" ? (
                <SelectField
                  value={transferKind}
                  onChange={(v) => setTransferKind(v as "" | "cashbox" | "partner")}
                  label={tla(locale, "la.col.type")}
                  options={[
                    { id: "", label: tla(locale, "la.transfer.all") },
                    { id: "cashbox", label: tla(locale, "la.transfer.cashbox") },
                    { id: "partner", label: tla(locale, "la.transfer.partner") },
                  ]}
                  className="w-[10.5rem]"
                />
              ) : null}
              {tab !== "networth" ? (
                <SearchField
                  value={query}
                  onChange={setQuery}
                  placeholder={tla(locale, tab === "customers" || tab === "suppliers" ? "la.search.parties" : `la.search.${tab}`)}
                  className="basis-full sm:basis-auto"
                />
              ) : null}
            </div>
          }
        >
          {tab === "docs" ? <DocsTable q={query} kind={kind} from={from} to={to} /> : null}
          {tab === "customers" ? <PartiesTable partyKind="customer" q={query} /> : null}
          {tab === "suppliers" ? <PartiesTable partyKind="supplier" q={query} /> : null}
          {tab === "cash" ? <CashTable q={query} from={from} to={to} /> : null}
          {tab === "expenses" ? <ExpensesTable q={query} from={from} to={to} /> : null}
          {tab === "moves" ? <MovesTable q={query} from={from} to={to} /> : null}
          {tab === "transfers" ? <TransfersTable q={query} kind={transferKind} from={from} to={to} /> : null}
          {tab === "networth" ? <NetWorthTable from={from} to={to} /> : null}
        </DashboardCard>
      )}
    </FinReportFrame>
  );
}

/** Debounced copy of a search string, so typing doesn't fire a request per key. */
function useDebounced(value: string, ms = 300): string {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function DocsTable({ q, kind, from, to }: { q: string; kind: string; from: string; to: string }) {
  const { locale } = useLocale();
  const dq = useDebounced(q);
  const { load, more, busy } = useArchivePages<LegacyDoc>(archiveUrl({ view: "docs", q: dq, kind, from, to, limit: PAGE }));
  if (load.status !== "ready") return <LoadState load={load} icon={FileText} />;
  const { rows, total, sums } = load.data;
  const columns: FinColumn<LegacyDoc>[] = [
    {
      id: "number",
      header: tla(locale, "la.col.number"),
      mobile: "title",
      render: (r) => (
        <span className="font-bold text-[var(--am-text-primary)]" dir="ltr">
          #{r.number}
        </span>
      ),
    },
    { id: "type", header: tla(locale, "la.col.type"), mobile: "subtitle", render: (r) => legacyKindLabel(r.kind, locale) },
    { id: "date", header: tla(locale, "la.col.date"), render: (r) => day(r.date, locale) },
    { id: "party", header: tla(locale, "la.col.party"), render: (r) => <span dir="auto">{dash(r.partyName ?? r.subtype)}</span> },
    { id: "payment", header: tla(locale, "la.col.payment"), mobile: "hidden", render: (r) => dash(r.payment) },
    { id: "lines", header: tla(locale, "la.col.lines"), align: "end", mobile: "hidden", render: (r) => formatCount(r.lines, locale) },
    { id: "total", header: tla(locale, "la.col.total"), align: "end", mobile: "value", render: (r) => <Money value={r.total} currency={EGP} /> },
  ];
  return (
    <>
      <FinTable<LegacyDoc>
        rows={rows}
        columns={columns}
        rowKey={(r) => `${r.kind}-${r.number}`}
        rowHref={(r) => legacyDocHref(r.kind, r.number)}
        rowLabel={(r) => `${legacyKindLabel(r.kind, locale)} #${r.number}`}
        pageSize={rows.length}
        minWidth={820}
        empty={<FinEmpty icon={FileText} message={tfr(locale, "fr.noMatch")} />}
        footer={{ label: `${tla(locale, "la.sum.matching")} (${formatCount(total, locale)})`, cells: { total: <Money value={sums.total ?? 0} currency={EGP} /> } }}
      />
      <LoadMore shown={rows.length} total={total} busy={busy} onMore={more} />
    </>
  );
}

function PartiesTable({ partyKind, q }: { partyKind: LegacyPartyKind; q: string }) {
  const { locale } = useLocale();
  const dq = useDebounced(q);
  const { load, more, busy } = useArchivePages<LegacyParty>(archiveUrl({ view: "parties", partyKind, q: dq, limit: PAGE }));
  if (load.status !== "ready") return <LoadState load={load} icon={Users} />;
  const { rows, total, sums } = load.data;
  return (
    <>
      <FinTable<LegacyParty>
        rows={rows}
        rowKey={(r) => r.partyId}
        rowHref={(r) => legacyStatementHref(partyKind, r.partyId)}
        rowLabel={(r) => r.partyName}
        pageSize={rows.length}
        minWidth={820}
        empty={<FinEmpty icon={Users} message={tfr(locale, "fr.noMatch")} />}
        footer={{ label: tla(locale, "la.sum.open"), cells: { balance: <Money value={sums.openBalance ?? 0} currency={EGP} /> } }}
        columns={[
          {
            id: "name",
            header: tla(locale, "la.col.name"),
            mobile: "title",
            render: (r) => (
              <span className="min-w-0">
                <span className="block truncate font-bold text-[var(--am-text-primary)] ltr:text-left rtl:text-right" dir="auto">
                  {r.partyName}
                </span>
                <span className="block text-[11px] text-[var(--am-text-muted)] rtl:text-right" dir="ltr">
                  {r.partyId}
                </span>
              </span>
            ),
          },
          { id: "entries", header: tla(locale, "la.col.entries"), align: "end", mobile: "hidden", render: (r) => formatCount(r.entries, locale) },
          { id: "charges", header: tla(locale, "la.col.charges"), align: "end", render: (r) => <Money value={r.charges} currency={EGP} /> },
          {
            id: "payments",
            header: tla(locale, "la.col.payments"),
            align: "end",
            render: (r) => <Money value={r.payments} currency={EGP} className="text-[var(--am-success-600)]" />,
          },
          { id: "last", header: tla(locale, "la.col.lastDate"), render: (r) => day(r.lastDate, locale) },
          {
            id: "balance",
            header: tla(locale, "la.col.balance"),
            align: "end",
            mobile: "value",
            render: (r) => <Money value={r.balance} currency={EGP} className="font-bold" />,
          },
        ]}
      />
      <LoadMore shown={rows.length} total={total} busy={busy} onMore={more} />
    </>
  );
}

/** Link to the archived document a ledger / cash line refers to, when there is one. */
function RefCell({ type, docRef: number }: { type: string | null; docRef: string | null }) {
  const kind = legacyKindForMovement(type);
  if (!number) return <>—</>;
  if (!kind || !/^\d+$/.test(number)) return <span dir="ltr">{number}</span>;
  return (
    <Link href={legacyDocHref(kind, number)} className="am-focus-ring relative z-[2] rounded font-semibold text-[var(--am-blue-700)] hover:underline" dir="ltr">
      #{number}
    </Link>
  );
}

function CashTable({ q, from, to }: { q: string; from: string; to: string }) {
  const { locale } = useLocale();
  const dq = useDebounced(q);
  const { load, more, busy } = useArchivePages<LegacyCashRow>(archiveUrl({ view: "cash", q: dq, from, to, limit: PAGE }));
  if (load.status !== "ready") return <LoadState load={load} icon={Wallet} />;
  const { rows, total, sums } = load.data;
  return (
    <>
      <FinTable<LegacyCashRow>
        rows={rows}
        rowKey={(r) => String(r.id)}
        pageSize={rows.length}
        minWidth={900}
        empty={<FinEmpty icon={Wallet} message={tfr(locale, "fr.noMatch")} />}
        footer={{
          label: `${tla(locale, "la.sum.matching")} (${formatCount(total, locale)})`,
          cells: {
            in: <Money value={sums.amountIn ?? 0} currency={EGP} />,
            out: <Money value={sums.amountOut ?? 0} currency={EGP} />,
          },
        }}
        columns={[
          { id: "date", header: tla(locale, "la.col.date"), mobile: "subtitle", render: (r) => `${day(r.date, locale)}${r.time ? ` · ${r.time}` : ""}` },
          { id: "type", header: tla(locale, "la.col.type"), mobile: "title", render: (r) => <span dir="auto">{dash(r.type)}</span> },
          { id: "party", header: tla(locale, "la.col.party"), render: (r) => <span dir="auto">{dash(r.party)}</span> },
          { id: "ref", header: tla(locale, "la.col.ref"), render: (r) => <RefCell type={r.type} docRef={r.ref} /> },
          { id: "cashbox", header: tla(locale, "la.col.cashbox"), mobile: "hidden", render: (r) => dash(r.cashbox) },
          {
            id: "in",
            header: tla(locale, "la.col.in"),
            align: "end",
            render: (r) => (r.amountIn ? <Money value={r.amountIn} currency={EGP} className="text-[var(--am-success-600)]" /> : "—"),
          },
          {
            id: "out",
            header: tla(locale, "la.col.out"),
            align: "end",
            render: (r) => (r.amountOut ? <Money value={r.amountOut} currency={EGP} className="text-[var(--am-danger-600)]" /> : "—"),
          },
        ]}
      />
      <LoadMore shown={rows.length} total={total} busy={busy} onMore={more} />
    </>
  );
}

function ExpensesTable({ q, from, to }: { q: string; from: string; to: string }) {
  const { locale } = useLocale();
  const dq = useDebounced(q);
  const { load, more, busy } = useArchivePages<LegacyExpenseRow>(archiveUrl({ view: "expenses", q: dq, from, to, limit: PAGE }));
  if (load.status !== "ready") return <LoadState load={load} icon={Receipt} />;
  const { rows, total, sums } = load.data;
  return (
    <>
      <FinTable<LegacyExpenseRow>
        rows={rows}
        rowKey={(r) => String(r.id)}
        pageSize={rows.length}
        minWidth={760}
        empty={<FinEmpty icon={Receipt} message={tfr(locale, "fr.noMatch")} />}
        footer={{ label: `${tla(locale, "la.sum.matching")} (${formatCount(total, locale)})`, cells: { amount: <Money value={sums.amount ?? 0} currency={EGP} /> } }}
        columns={[
          { id: "date", header: tla(locale, "la.col.date"), mobile: "subtitle", render: (r) => day(r.date, locale) },
          { id: "description", header: tla(locale, "la.col.description"), mobile: "title", render: (r) => <span dir="auto">{dash(r.description)}</span> },
          { id: "category", header: tla(locale, "la.col.category"), render: (r) => <span dir="auto">{dash(r.category)}</span> },
          { id: "cashbox", header: tla(locale, "la.col.cashbox"), mobile: "hidden", render: (r) => dash(r.cashbox) },
          { id: "amount", header: tla(locale, "la.col.amount"), align: "end", mobile: "value", render: (r) => <Money value={r.amount} currency={EGP} /> },
        ]}
      />
      <LoadMore shown={rows.length} total={total} busy={busy} onMore={more} />
    </>
  );
}

function MovesTable({ q, from, to }: { q: string; from: string; to: string }) {
  const { locale } = useLocale();
  const dq = useDebounced(q);
  const { load, more, busy } = useArchivePages<LegacyMoveRow>(archiveUrl({ view: "moves", q: dq, from, to, limit: PAGE }));
  if (load.status !== "ready") return <LoadState load={load} icon={Package} />;
  const { rows, total, sums } = load.data;
  return (
    <>
      <FinTable<LegacyMoveRow>
        rows={rows}
        rowKey={(r) => String(r.id)}
        pageSize={rows.length}
        minWidth={900}
        empty={<FinEmpty icon={Package} message={tfr(locale, "fr.noMatch")} />}
        footer={{
          label: `${tla(locale, "la.sum.qty")} (${formatCount(total, locale)})`,
          cells: { qty: <span dir="ltr">{formatCount(sums.qty ?? 0, locale)}</span> },
        }}
        columns={[
          { id: "date", header: tla(locale, "la.col.date"), mobile: "subtitle", render: (r) => day(r.date, locale) },
          {
            id: "item",
            header: tla(locale, "la.col.item"),
            mobile: "title",
            render: (r) => (
              <span className="min-w-0">
                <span className="block truncate font-bold text-[var(--am-text-primary)] ltr:text-left rtl:text-right" dir="auto">
                  {dash(r.itemName)}
                </span>
                <span className="block text-[11px] text-[var(--am-text-muted)] rtl:text-right" dir="ltr">
                  {dash(r.itemCode)}
                </span>
              </span>
            ),
          },
          { id: "type", header: tla(locale, "la.col.type"), render: (r) => <span dir="auto">{dash(r.type)}</span> },
          { id: "ref", header: tla(locale, "la.col.ref"), render: (r) => <RefCell type={r.type} docRef={r.ref} /> },
          { id: "warehouse", header: tla(locale, "la.col.warehouse"), mobile: "hidden", render: (r) => <span dir="auto">{dash(r.warehouse)}</span> },
          { id: "party", header: tla(locale, "la.col.party"), mobile: "hidden", render: (r) => <span dir="auto">{dash(r.party)}</span> },
          {
            id: "qty",
            header: tla(locale, "la.col.qty"),
            align: "end",
            mobile: "value",
            render: (r) => (
              <span dir="ltr" className={cn("font-bold tabular-nums", r.qty < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]")}>
                {r.qty > 0 ? "+" : ""}
                {formatCount(r.qty, locale)}
              </span>
            ),
          },
        ]}
      />
      <LoadMore shown={rows.length} total={total} busy={busy} onMore={more} />
    </>
  );
}

function TransfersTable({ q, kind, from, to }: { q: string; kind: string; from: string; to: string }) {
  const { locale } = useLocale();
  const dq = useDebounced(q);
  const { load, more, busy } = useArchivePages<LegacyTransferRow>(archiveUrl({ view: "transfers", q: dq, kind, from, to, limit: PAGE }));
  if (load.status !== "ready") return <LoadState load={load} icon={ArrowLeftRight} />;
  const { rows, total, sums } = load.data;
  return (
    <>
      <FinTable<LegacyTransferRow>
        rows={rows}
        rowKey={(r) => String(r.id)}
        pageSize={rows.length}
        minWidth={820}
        empty={<FinEmpty icon={ArrowLeftRight} message={tfr(locale, "fr.noMatch")} />}
        footer={{ label: `${tla(locale, "la.sum.matching")} (${formatCount(total, locale)})`, cells: { amount: <Money value={sums.amount ?? 0} currency={EGP} /> } }}
        columns={[
          { id: "date", header: tla(locale, "la.col.date"), mobile: "subtitle", render: (r) => `${day(r.date, locale)}${r.time ? ` · ${r.time}` : ""}` },
          { id: "type", header: tla(locale, "la.col.type"), mobile: "title", render: (r) => tla(locale, r.kind === "partner" ? "la.transfer.partner" : "la.transfer.cashbox") },
          { id: "from", header: tla(locale, "la.col.from"), render: (r) => <span dir="auto">{dash(r.source)}</span> },
          { id: "to", header: tla(locale, "la.col.to"), render: (r) => <span dir="auto">{dash(r.target)}</span> },
          { id: "note", header: tla(locale, "la.col.note"), mobile: "hidden", render: (r) => <span dir="auto">{dash(r.note)}</span> },
          { id: "amount", header: tla(locale, "la.col.amount"), align: "end", mobile: "value", render: (r) => <Money value={r.amount} currency={EGP} /> },
        ]}
      />
      <LoadMore shown={rows.length} total={total} busy={busy} onMore={more} />
    </>
  );
}

function NetWorthTable({ from, to }: { from: string; to: string }) {
  const { locale } = useLocale();
  const { load, more, busy } = useArchivePages<LegacyNetWorthRow>(archiveUrl({ view: "networth", from, to, limit: PAGE }));
  if (load.status !== "ready") return <LoadState load={load} icon={TrendingUp} />;
  const { rows, total } = load.data;
  return (
    <>
      <FinTable<LegacyNetWorthRow>
        rows={rows}
        rowKey={(r) => String(r.id)}
        pageSize={rows.length}
        minWidth={820}
        empty={<FinEmpty icon={TrendingUp} message={tfr(locale, "fr.noMatch")} />}
        columns={[
          { id: "date", header: tla(locale, "la.col.date"), mobile: "title", render: (r) => day(r.date, locale) },
          { id: "stock", header: tla(locale, "la.col.stock"), align: "end", render: (r) => <Money value={r.stock} currency={EGP} /> },
          { id: "cash", header: tla(locale, "la.col.cashbox"), align: "end", render: (r) => <Money value={r.cash} currency={EGP} /> },
          { id: "receivables", header: tla(locale, "la.col.receivables"), align: "end", render: (r) => <Money value={r.receivables} currency={EGP} /> },
          { id: "payables", header: tla(locale, "la.col.payables"), align: "end", render: (r) => <Money value={r.payables} currency={EGP} className="text-[var(--am-danger-600)]" /> },
          { id: "total", header: tla(locale, "la.col.netWorth"), align: "end", mobile: "value", render: (r) => <Money value={r.total} currency={EGP} className="font-bold" /> },
        ]}
      />
      <LoadMore shown={rows.length} total={total} busy={busy} onMore={more} />
    </>
  );
}

/* ───────────────────────────── document ───────────────────────────── */

export function LegacyDocView({ kind, number }: { kind: string; number: string }) {
  const { locale } = useLocale();
  const load = useArchive<{ doc: LegacyDoc; lines: LegacyDocLine[] }>(archiveUrl({ view: "doc", kind, number }));
  const back = { backHref: "/reports/financial/legacy-archive", backLabel: tla(locale, "la.back") };

  if (load.status !== "ready") {
    return (
      <FinReportFrame report="legacy-archive" title={tla(locale, "la.title")} {...back}>
        <DashboardCard title={tla(locale, "la.title")} icon={<FileText className="size-[18px]" aria-hidden />} headerTone="plain" className="relative z-[1] h-auto min-h-0">
          <LoadState load={load} icon={FileText} />
        </DashboardCard>
      </FinReportFrame>
    );
  }

  const { doc, lines } = load.data;
  const title = `${legacyKindLabel(doc.kind, locale)} #${doc.number}`;
  const kpis: FinKpi[] = [
    { id: "total", icon: Scale, tone: "blue", label: tla(locale, "la.col.total"), value: money(doc.total, EGP, locale) },
    doc.cost == null
      ? { id: "lines", icon: Layers, tone: "purple", label: tla(locale, "la.doc.lines"), value: formatCount(doc.lines, locale) }
      : {
          id: "profit",
          icon: TrendingUp,
          tone: "purple",
          label: tla(locale, "la.doc.profit"),
          value: money(doc.total - doc.cost, EGP, locale),
          footer: `${tla(locale, "la.doc.cost")}: ${money(doc.cost, EGP, locale)}`,
        },
    { id: "date", icon: CalendarRange, tone: "green", label: tla(locale, "la.col.date"), value: day(doc.date, locale), footer: doc.time ?? undefined },
    {
      id: "party",
      icon: UserRound,
      tone: "orange",
      label: tla(locale, "la.col.party"),
      // KPI values render LTR (numbers); isolate the Arabic name so "(م)" isn't mirrored.
      value: `\u2067${doc.partyName ?? doc.subtype ?? "—"}\u2069`,
      href: doc.partyKind && doc.partyId ? legacyStatementHref(doc.partyKind, doc.partyId) : undefined,
    },
  ];

  const meta: { label: string; value: string }[] = [
    { label: tla(locale, "la.col.warehouse"), value: dash(doc.warehouse) },
    { label: tla(locale, "la.doc.cashbox"), value: dash(doc.cashbox) },
    { label: tla(locale, "la.col.payment"), value: dash(doc.payment) },
    { label: tla(locale, "la.doc.seller"), value: dash(doc.seller) },
    { label: tla(locale, "la.doc.user"), value: dash(doc.user) },
    ...(doc.subtype ? [{ label: tla(locale, doc.kind === "stock_transfer" ? "la.doc.toWarehouse" : "la.doc.subtype"), value: doc.subtype }] : []),
  ];

  function exportModel(): DocumentExportModel {
    return {
      documentId: `QS-${doc.kind}-${doc.number}`,
      title,
      subtitle: day(doc.date, locale),
      kindLabel: tla(locale, "la.title"),
      locale,
      meta: [{ label: tla(locale, "la.col.party"), value: dash(doc.partyName) }, ...meta],
      columns: [
        { key: "item", label: tla(locale, "la.col.item") },
        { key: "code", label: tla(locale, "la.col.code") },
        { key: "qty", label: tla(locale, "la.col.qty"), align: "end" },
        { key: "price", label: tla(locale, "la.col.price"), align: "end" },
        { key: "total", label: tla(locale, "la.col.total"), align: "end" },
      ],
      rows: lines.map((l) => ({
        cells: {
          item: dash(l.itemName),
          code: dash(l.itemCode),
          qty: formatCount(l.qty, locale),
          price: money(l.price, EGP, locale),
          total: money(l.total, EGP, locale),
        },
      })),
      totals: [{ label: tla(locale, "la.col.total"), value: money(doc.total, EGP, locale) }],
      fileStem: `quick-systems-${doc.kind}-${doc.number}`,
    };
  }

  return (
    <FinReportFrame
      report="legacy-archive"
      title={title}
      subtitle={tla(locale, "la.readOnly")}
      {...back}
      actions={<DocumentExportMenu getModel={exportModel} compact align="end" />}
      kpis={kpis}
    >
      <DashboardCard
        title={tla(locale, "la.doc.lines")}
        icon={<Hash className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="relative z-[1] h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      >
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-[var(--am-border-default)] px-4 py-3 text-[12px] sm:grid-cols-3 lg:grid-cols-6">
          {meta.map((m) => (
            <div key={m.label} className="min-w-0">
              <dt className="truncate text-[var(--am-text-muted)]">{m.label}</dt>
              <dd className="truncate font-semibold text-[var(--am-text-primary)]" dir="auto">
                {m.value}
              </dd>
            </div>
          ))}
        </dl>
        <FinTable<LegacyDocLine>
          rows={lines}
          rowKey={(l) => String(l.seq)}
          pageSize={Math.max(lines.length, 1)}
          minWidth={760}
          empty={<FinEmpty icon={Hash} message={tfr(locale, "fr.empty")} />}
          footer={{ label: tla(locale, "la.col.total"), cells: { total: <Money value={doc.total} currency={EGP} /> } }}
          columns={[
            {
              id: "item",
              header: tla(locale, "la.col.item"),
              mobile: "title",
              render: (l) => (
                <span className="min-w-0">
                  <span className="block truncate font-bold text-[var(--am-text-primary)] ltr:text-left rtl:text-right" dir="auto">
                    {dash(l.itemName)}
                  </span>
                  <span className="block text-[11px] text-[var(--am-text-muted)] rtl:text-right" dir="ltr">
                    {dash(l.itemCode)}
                  </span>
                </span>
              ),
            },
            { id: "brand", header: tla(locale, "la.col.brand"), mobile: "hidden", render: (l) => <span dir="auto">{dash(l.brand)}</span> },
            { id: "qty", header: tla(locale, "la.col.qty"), align: "end", render: (l) => formatCount(l.qty, locale) },
            { id: "price", header: tla(locale, "la.col.price"), align: "end", render: (l) => <Money value={l.price} currency={EGP} /> },
            {
              id: "discount",
              header: tla(locale, "la.col.discount"),
              align: "end",
              mobile: "hidden",
              render: (l) => (l.discount ? <Money value={l.discount} currency={EGP} /> : "—"),
            },
            { id: "total", header: tla(locale, "la.col.total"), align: "end", mobile: "value", render: (l) => <Money value={l.total} currency={EGP} /> },
          ]}
        />
      </DashboardCard>
    </FinReportFrame>
  );
}

/* ───────────────────────────── statement ───────────────────────────── */

export function LegacyStatementView({ partyKind, partyId }: { partyKind: string; partyId: string }) {
  const { locale } = useLocale();
  const load = useArchive<{ party: LegacyParty; rows: LegacyLedgerRow[] }>(archiveUrl({ view: "statement", partyKind, id: partyId }));
  const back = {
    backHref: `/reports/financial/legacy-archive?tab=${partyKind === "supplier" ? "suppliers" : "customers"}`,
    backLabel: tla(locale, "la.back"),
  };

  if (load.status !== "ready") {
    return (
      <FinReportFrame report="legacy-archive" title={tla(locale, "la.stmt.title")} {...back}>
        <DashboardCard title={tla(locale, "la.stmt.title")} icon={<Users className="size-[18px]" aria-hidden />} headerTone="plain" className="relative z-[1] h-auto min-h-0">
          <LoadState load={load} icon={Users} />
        </DashboardCard>
      </FinReportFrame>
    );
  }

  const { party, rows } = load.data;
  const isCustomer = party.partyKind === "customer";
  const newestFirst = [...rows].reverse();
  const kpis: FinKpi[] = [
    { id: "charges", icon: ArrowUpRight, tone: "purple", label: tla(locale, "la.col.charges"), value: money(party.charges, EGP, locale) },
    { id: "payments", icon: ArrowDownLeft, tone: "green", label: tla(locale, "la.col.payments"), value: money(party.payments, EGP, locale) },
    {
      id: "balance",
      icon: Scale,
      tone: "orange",
      label: tla(locale, isCustomer ? "la.stmt.customerBalance" : "la.stmt.supplierBalance"),
      value: money(party.balance, EGP, locale),
    },
    { id: "entries", icon: Hash, tone: "blue", label: tla(locale, "la.col.entries"), value: formatCount(party.entries, locale), footer: day(party.lastDate, locale) },
  ];

  function exportModel(): DocumentExportModel {
    return {
      documentId: `QS-${party.partyKind}-${party.partyId}`,
      title: `${tla(locale, "la.stmt.title")} — ${party.partyName}`,
      subtitle: tla(locale, "la.title"),
      kindLabel: tla(locale, "la.title"),
      locale,
      meta: [{ label: tla(locale, "la.col.code"), value: party.partyId }],
      columns: [
        { key: "date", label: tla(locale, "la.col.date") },
        { key: "type", label: tla(locale, "la.col.type") },
        { key: "ref", label: tla(locale, "la.col.ref") },
        { key: "charge", label: tla(locale, "la.col.charges"), align: "end" },
        { key: "payment", label: tla(locale, "la.col.payments"), align: "end" },
        { key: "balance", label: tla(locale, "la.col.balance"), align: "end" },
      ],
      rows: rows.map((r) => ({
        cells: {
          date: day(r.date, locale),
          type: dash(r.type),
          ref: dash(r.ref),
          charge: r.charge ? money(r.charge, EGP, locale) : "—",
          payment: r.payment ? money(r.payment, EGP, locale) : "—",
          balance: money(r.balance, EGP, locale),
        },
      })),
      totals: [{ label: tla(locale, "la.stmt.final"), value: money(party.balance, EGP, locale) }],
      fileStem: `quick-systems-${party.partyKind}-${party.partyId}`,
    };
  }

  return (
    <FinReportFrame
      report="legacy-archive"
      title={party.partyName}
      subtitle={`${tla(locale, "la.stmt.title")} · ${tla(locale, "la.readOnly")}`}
      {...back}
      actions={<DocumentExportMenu getModel={exportModel} compact align="end" />}
      kpis={kpis}
    >
      <DashboardCard
        title={tla(locale, "la.stmt.title")}
        icon={<FileText className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="relative z-[1] h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      >
        <FinTable<LegacyLedgerRow>
          rows={newestFirst}
          rowKey={(r) => String(r.id)}
          pageSize={50}
          minWidth={900}
          empty={<FinEmpty icon={FileText} message={tfr(locale, "fr.empty")} />}
          footer={{
            label: tla(locale, "la.stmt.final"),
            cells: {
              charge: <Money value={party.charges} currency={EGP} />,
              payment: <Money value={party.payments} currency={EGP} />,
              balance: <Money value={party.balance} currency={EGP} />,
            },
          }}
          columns={[
            { id: "date", header: tla(locale, "la.col.date"), mobile: "subtitle", render: (r) => day(r.date, locale) },
            { id: "type", header: tla(locale, "la.col.type"), mobile: "title", render: (r) => <span dir="auto">{dash(r.type)}</span> },
            { id: "ref", header: tla(locale, "la.col.ref"), render: (r) => <RefCell type={r.type} docRef={r.ref} /> },
            { id: "method", header: tla(locale, "la.col.method"), mobile: "hidden", render: (r) => <span dir="auto">{dash(r.method)}</span> },
            { id: "charge", header: tla(locale, "la.col.charges"), align: "end", render: (r) => (r.charge ? <Money value={r.charge} currency={EGP} /> : "—") },
            {
              id: "payment",
              header: tla(locale, "la.col.payments"),
              align: "end",
              render: (r) => (r.payment ? <Money value={r.payment} currency={EGP} className="text-[var(--am-success-600)]" /> : "—"),
            },
            { id: "balance", header: tla(locale, "la.col.balance"), align: "end", mobile: "value", render: (r) => <Money value={r.balance} currency={EGP} className="font-bold" /> },
          ]}
        />
      </DashboardCard>
    </FinReportFrame>
  );
}
