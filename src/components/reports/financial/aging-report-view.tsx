"use client";

import { isPartyOpeningId } from "@/lib/party-openings-store";
import { NewOperationMenu, pickMenu } from "@/components/reports/financial/fin-dialogs";
import { useMemo, useState } from "react";
import { CircleAlert, Clock, FileWarning, Hourglass, PieChart as PieIcon, Sigma, Timer, Users } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import type { KpiTone } from "@/components/dashboard/kpi-tile";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tfr } from "@/i18n/financial-reports";
import { agingBucketLabel } from "@/lib/aging-bucket-label";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import type { DocumentExportModel } from "@/lib/document-export-model";
import {
  AGING_BUCKETS,
  buildAgingReport,
  type AgingBucket,
  type AgingKind,
  type AgingReport,
  type FinCurrency,
} from "@/lib/financial-reports-hub";
import { formatCount, formatIsoDate, formatShare } from "@/lib/format";
import { purchaseInvoiceDetailsHref, salesInvoicesHref } from "@/lib/record-routes";
import { useLocale } from "@/providers/locale-provider";

import {
  AsOfInput,
  CurrencySwitch,
  FinEmpty,
  FinReportFrame,
  FinTable,
  Money,
  SearchField,
  Segmented,
  bucketColor,
  money,
  partyName,
  partyStatementHref,
  useFinanceData,
  type FinKpi,
} from "./fin-shared";

const BUCKET_ICON = [Clock, Hourglass, Timer, FileWarning, CircleAlert] as const;
const BUCKET_TONE: readonly KpiTone[] = ["green", "blue", "orange", "orange", "red"];

function emptyAging(kind: AgingKind, currency: FinCurrency): AgingReport {
  const b = () => ({ amount: 0, count: 0 });
  return { kind, asOf: "", currency, total: 0, buckets: { not_due: b(), d1_30: b(), d31_60: b(), d61_90: b(), d90_plus: b() }, invoices: [], parties: [] };
}

function share(part: number, total: number) {
  return total > 0 ? Math.round((part / total) * 1000) / 10 : 0;
}

/** Stacked 100% bar + legend with amount, share and count per bucket. */
export function AgingDistribution({ report, compact = false }: { report: AgingReport; compact?: boolean }) {
  const { locale } = useLocale();
  const c = report.currency;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-[var(--am-surface-page)]" role="img" aria-label={tfr(locale, "fr.ag.distribution")}>
        {AGING_BUCKETS.map((b, i) => {
          const pct = share(report.buckets[b].amount, report.total);
          return pct > 0 ? (
            <span key={b} className="h-full first:rounded-s-full last:rounded-e-full" style={{ width: `${pct}%`, background: bucketColor(i) }} title={`${agingBucketLabel(b, locale)} · ${formatShare(pct, locale)}`} />
          ) : null;
        })}
      </div>
      <ul className={cn("grid gap-2", compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-1")}>
        {AGING_BUCKETS.map((b, i) => {
          const v = report.buckets[b];
          const pct = share(v.amount, report.total);
          return (
            <li key={b} className="flex min-w-0 items-center gap-2.5 rounded-[10px] border border-[var(--am-border-default)] px-3 py-2">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: bucketColor(i) }} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-bold text-[var(--am-text-primary)]" dir="auto">
                  {agingBucketLabel(b, locale)}
                </span>
                <span className="block text-[10.5px] text-[var(--am-text-muted)]">
                  {formatCount(v.count, locale)} {tfr(locale, "fr.invoices")} · <span dir="ltr">{formatShare(pct, locale)}</span>
                </span>
              </span>
              <Money value={v.amount} currency={c} className="shrink-0 text-[12.5px] font-extrabold text-[var(--am-text-primary)]" />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AgingReportView({ kind }: { kind: AgingKind }) {
  const { locale } = useLocale();
  const { ready, token } = useFinanceData();
  const [asOfPick, setAsOf] = useState<string | null>(null);
  const asOf = asOfPick ?? (ready ? todayIsoDate() : "1970-01-01");
  const [currency, setCurrency] = useState<FinCurrency>("EGP");
  const [bucket, setBucket] = useState<"all" | AgingBucket>("all");
  const [query, setQuery] = useState("");
  const isAr = kind === "ar";
  const statementKind = isAr ? "customer" : "supplier";

  const r = useMemo(
    () => (ready ? buildAgingReport(kind, asOf, currency) : emptyAging(kind, currency)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, kind, asOf, currency, token],
  );

  const invoices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return r.invoices.filter((inv) => {
      if (bucket !== "all" && inv.bucket !== bucket) return false;
      if (!q) return true;
      return `${inv.invoiceNumber} ${inv.partyCode} ${inv.partyNameEn} ${inv.partyNameAr}`.toLowerCase().includes(q);
    });
  }, [r.invoices, bucket, query]);

  const c = currency;
  const kpis: FinKpi[] = [
    {
      id: "total",
      icon: Sigma,
      tone: "purple",
      label: tfr(locale, "fr.ag.total"),
      value: money(r.total, c, locale),
      footer: `${formatCount(r.invoices.length, locale)} ${tfr(locale, "fr.invoices")} · ${formatCount(r.parties.length, locale)} ${tfr(locale, isAr ? "fr.st.customers" : "fr.st.suppliers")}`,
    },
    ...AGING_BUCKETS.map((b, i) => ({
      id: b,
      icon: BUCKET_ICON[i]!,
      tone: BUCKET_TONE[i]!,
      label: agingBucketLabel(b, locale),
      value: money(r.buckets[b].amount, c, locale),
      footer: `${formatCount(r.buckets[b].count, locale)} ${tfr(locale, "fr.invoices")} · ${formatShare(share(r.buckets[b].amount, r.total), locale)}`,
      valueTone: (r.buckets[b].amount > 0 ? BUCKET_TONE[i] : "neutral") as KpiTone | "neutral",
    })),
  ];

  function invoiceHref(id: string) {
    if (isPartyOpeningId(id)) return null;
    return isAr ? salesInvoicesHref({ highlight: id }) : purchaseInvoiceDetailsHref(id);
  }

  function getExportModel(): DocumentExportModel | null {
    if (!ready) return null;
    return {
      documentId: `${kind.toUpperCase()}-AGING-${c}-${asOf}`,
      title: tfr(locale, isAr ? "fr.r.arAging" : "fr.r.apAging"),
      subtitle: `${tfr(locale, "fr.asOf")} ${formatIsoDate(asOf, locale)}`,
      kindLabel: tfr(locale, "fr.title"),
      locale,
      meta: [
        { label: tfr(locale, "fr.currency"), value: c },
        ...AGING_BUCKETS.map((b) => ({ label: agingBucketLabel(b, locale), value: money(r.buckets[b].amount, c, locale) })),
      ],
      columns: [
        { key: "invoice", label: tfr(locale, "fr.ag.col.invoice") },
        { key: "party", label: tfr(locale, isAr ? "fr.ag.col.customer" : "fr.ag.col.supplier") },
        { key: "date", label: tfr(locale, isAr ? "fr.ag.col.invoiceDate" : "fr.ag.col.dueDate") },
        { key: "days", label: tfr(locale, "fr.ag.col.days"), align: "end" },
        { key: "bucket", label: tfr(locale, "fr.ag.col.bucket") },
        { key: "outstanding", label: tfr(locale, "fr.ag.col.outstanding"), align: "end" },
      ],
      rows: invoices.map((inv) => ({
        cells: {
          invoice: inv.invoiceNumber,
          party: `${inv.partyCode} — ${partyName(inv, locale)}`,
          date: formatIsoDate(inv.referenceDate, locale),
          days: inv.daysPast,
          bucket: agingBucketLabel(inv.bucket, locale),
          outstanding: money(inv.outstanding, c, locale),
        },
      })),
      totals: [{ label: tfr(locale, "fr.ag.total"), value: money(r.total, c, locale) }],
      notes: tfr(locale, isAr ? "fr.ag.arBasis" : "fr.ag.apBasis"),
      fileStem: `${kind}-aging-${c}-${asOf}`,
    };
  }

  const bucketCols = AGING_BUCKETS.map((b, i) => ({
    id: b,
    header: (
      <span className="inline-flex items-center gap-1">
        <span className="size-2 rounded-full" style={{ background: bucketColor(i) }} aria-hidden />
        <span dir="auto">{agingBucketLabel(b, locale)}</span>
      </span>
    ),
    align: "end" as const,
    render: (p: AgingReport["parties"][number]) =>
      p.buckets[b] > 0 ? (
        <Money value={p.buckets[b]} currency={c} className={cn(i >= 3 ? "font-bold text-[var(--am-danger-600)]" : "text-[var(--am-text-primary)]")} />
      ) : (
        <span className="text-[var(--am-text-muted)]">—</span>
      ),
  }));

  return (
    <FinReportFrame
      report={isAr ? "ar-aging" : "ap-aging"}
      subtitle={
        <span>
          {tfr(locale, isAr ? "fr.ag.arBasis" : "fr.ag.apBasis")} · <span dir="ltr">{ready ? formatIsoDate(asOf, locale) : " "}</span>
        </span>
      }
      actions={
        <>
          <CurrencySwitch value={currency} onChange={setCurrency} />
          <AsOfInput value={asOf} onChange={setAsOf} />
          <NewOperationMenu items={pickMenu([kind === "ar" ? "receipt" : "payment"])} />
          <DocumentExportMenu getModel={getExportModel} disabled={!ready} compact align="end" />
        </>
      }
      kpis={kpis}
    >
      <div className="am-fin-split-grid relative z-[1]" data-balance="wide-end">
        <div className="min-w-0">
          <DashboardCard
            title={tfr(locale, "fr.ag.distribution")}
            icon={<PieIcon className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-3.5"
          >
            {r.total === 0 ? <FinEmpty icon={PieIcon} message={tfr(locale, "fr.hub.noBalances")} /> : <AgingDistribution report={r} />}
          </DashboardCard>
        </div>
        <div className="min-w-0">
          <DashboardCard
            title={tfr(locale, "fr.ag.byParty")}
            icon={<Users className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          >
            <FinTable
              rows={r.parties}
              rowKey={(p) => p.partyId}
              rowHref={(p) => partyStatementHref(statementKind, p.partyId)}
              rowLabel={(p) => `${p.partyCode} — ${partyName(p, locale)}`}
              pageSize={10}
              minWidth={720}
              empty={<FinEmpty icon={Users} message={tfr(locale, "fr.hub.noBalances")} />}
              footer={{
                label: tfr(locale, "fr.total"),
                cells: {
                  ...Object.fromEntries(AGING_BUCKETS.map((b) => [b, <Money key={b} value={r.buckets[b].amount} currency={c} />])),
                  total: <Money value={r.total} currency={c} />,
                },
              }}
              columns={[
                {
                  id: "party",
                  header: tfr(locale, isAr ? "fr.ag.col.customer" : "fr.ag.col.supplier"),
                  mobile: "title",
                  render: (p) => (
                    <span className="min-w-0">
                      <span className="block truncate font-bold text-[var(--am-text-primary)]">{partyName(p, locale)}</span>
                      <span className="block text-[11px] text-[var(--am-text-muted)] rtl:text-right" dir="ltr">
                        {p.partyCode} · {formatCount(p.invoiceCount, locale)} {tfr(locale, "fr.invoices")}
                      </span>
                    </span>
                  ),
                },
                ...bucketCols,
                {
                  id: "total",
                  header: tfr(locale, "fr.total"),
                  align: "end",
                  mobile: "value",
                  render: (p) => <Money value={p.total} currency={c} className="font-extrabold text-[var(--am-text-primary)]" />,
                },
              ]}
            />
          </DashboardCard>
        </div>
      </div>

      <DashboardCard
        title={tfr(locale, "fr.ag.invoices")}
        icon={<FileWarning className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="relative z-[1] h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            <SearchField value={query} onChange={setQuery} className="basis-full sm:basis-auto" />
            <Segmented
              value={bucket}
              onChange={setBucket}
              label={tfr(locale, "fr.ag.col.bucket")}
              className="max-w-full overflow-x-auto"
              options={[{ id: "all" as const, label: tfr(locale, "fr.all") }, ...AGING_BUCKETS.map((b) => ({ id: b, label: agingBucketLabel(b, locale) }))]}
            />
          </div>
        }
      >
        <FinTable
          rows={invoices}
          rowKey={(inv) => inv.invoiceId}
          rowHref={(inv) => invoiceHref(inv.invoiceId)}
          rowLabel={(inv) => inv.invoiceNumber}
          minWidth={820}
          empty={<FinEmpty icon={FileWarning} message={r.invoices.length === 0 ? tfr(locale, "fr.hub.noBalances") : tfr(locale, "fr.noMatch")} />}
          footer={
            invoices.length > 0
              ? { label: tfr(locale, "fr.total"), cells: { outstanding: <Money value={invoices.reduce((s, i) => s + i.outstanding, 0)} currency={c} /> } }
              : undefined
          }
          columns={[
            {
              id: "invoice",
              header: tfr(locale, "fr.ag.col.invoice"),
              mobile: "title",
              render: (inv) => (
                <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
                  {inv.invoiceNumber}
                </span>
              ),
            },
            {
              id: "party",
              header: tfr(locale, isAr ? "fr.ag.col.customer" : "fr.ag.col.supplier"),
              mobile: "subtitle",
              render: (inv) => <span className="truncate font-semibold text-[var(--am-text-primary)]">{partyName(inv, locale)}</span>,
            },
            {
              id: "date",
              header: tfr(locale, isAr ? "fr.ag.col.invoiceDate" : "fr.ag.col.dueDate"),
              render: (inv) => (
                <span className="whitespace-nowrap text-[var(--am-text-secondary)]" dir="ltr">
                  {formatIsoDate(inv.referenceDate, locale)}
                </span>
              ),
            },
            { id: "days", header: tfr(locale, "fr.ag.col.days"), align: "end", render: (inv) => formatCount(inv.daysPast, locale) },
            {
              id: "bucket",
              header: tfr(locale, "fr.ag.col.bucket"),
              render: (inv) => {
                const i = AGING_BUCKETS.indexOf(inv.bucket);
                return (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold"
                    style={{
                      color: bucketColor(i),
                      background: `color-mix(in srgb, ${bucketColor(i)} 13%, var(--am-surface-raised))`,
                    }}
                  >
                    {agingBucketLabel(inv.bucket, locale)}
                  </span>
                );
              },
            },
            {
              id: "outstanding",
              header: tfr(locale, "fr.ag.col.outstanding"),
              align: "end",
              mobile: "value",
              render: (inv) => <Money value={inv.outstanding} currency={c} className="font-bold text-[var(--am-text-primary)]" />,
            },
          ]}
        />
      </DashboardCard>
    </FinReportFrame>
  );
}
