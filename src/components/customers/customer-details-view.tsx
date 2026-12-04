"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, Pencil, Power } from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { td } from "@/i18n/dashboard";
import { to, type OpsKey } from "@/i18n/ops";
import { useClientActivity } from "@/lib/client-activity-store";
import {
  buildCustomerDerivedStatement,
  buildCustomerHistorySummary,
} from "@/lib/customer-ar";
import {
  getCustomerById,
  setCustomerStatus,
  useCustomers,
  useCustomersHydrated,
} from "@/lib/customers-store";
import { formatDateTime, formatIsoDate, formatMoney } from "@/lib/format";
import {
  customerDetailsHref,
  salesInvoicesHref,
  salesReturnsHref,
} from "@/lib/record-routes";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  listSalesInvoices,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import { listSalesReturns } from "@/lib/sales-returns-store";
import { useLocale } from "@/providers/locale-provider";

const TAB_KEYS: Record<
  "overview" | "invoices" | "returns" | "receipts" | "statement" | "activity",
  OpsKey
> = {
  overview: "customers.tab.overview",
  invoices: "customers.tab.invoices",
  returns: "customers.tab.returns",
  receipts: "customers.tab.receipts",
  statement: "customers.tab.statement",
  activity: "customers.tab.activity",
};

type CustomerTab = keyof typeof TAB_KEYS;

function isTab(value: string | null): value is CustomerTab {
  return Boolean(value && value in TAB_KEYS);
}

function CustomerDetailsInner({ customerId }: { customerId: string }) {
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydrated = useCustomersHydrated();
  useCustomers();
  const activity = useClientActivity();
  const customer = getCustomerById(customerId);

  const [tab, setTab] = useState<CustomerTab>(() => {
    const raw = searchParams.get("tab");
    return isTab(raw) ? raw : "overview";
  });

  const summary = useMemo(
    () => (customer ? buildCustomerHistorySummary(customer.id) : null),
    [customer],
  );

  const invoices = useMemo(
    () =>
      customer
        ? listSalesInvoices().filter(
            (i) => i.customerId === customer.id && i.status === "posted",
          )
        : [],
    [customer],
  );

  const returns = useMemo(() => {
    if (!customer) return [];
    const ids = new Set(invoices.map((i) => i.id));
    return listSalesReturns().filter(
      (r) => r.status === "posted" && ids.has(r.invoiceId),
    );
  }, [customer, invoices]);

  const receipts = useMemo(
    () =>
      customer
        ? listReceiptsPayments().filter(
            (v) =>
              v.status === "posted" &&
              v.type === "receipt" &&
              v.partyType === "customer" &&
              v.partyId === customer.id,
          )
        : [],
    [customer],
  );

  const statement = useMemo(
    () => (customer ? buildCustomerDerivedStatement(customer.id) : []),
    [customer],
  );

  const customerActivity = useMemo(
    () =>
      customer
        ? activity.filter(
            (e) => e.entityType === "customer" && e.entityId === customer.id,
          )
        : [],
    [activity, customer],
  );

  function selectTab(next: CustomerTab) {
    setTab(next);
    router.replace(customerDetailsHref(customerId, { tab: next }), {
      scroll: false,
    });
  }

  if (!hydrated) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {to(locale, "ops.loading")}
        </p>
      </PageFrame>
    );
  }

  if (!customer || !summary) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {to(locale, "customers.detail.notFound")}
        </p>
        <Link
          href="/customers"
          className="am-focus-ring inline-flex w-fit items-center gap-1 text-[13px] font-semibold text-[var(--am-blue-700)]"
        >
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
          {to(locale, "customers.detail.back")}
        </Link>
      </PageFrame>
    );
  }

  const name = locale === "ar" ? customer.nameAr : customer.nameEn;
  const address = locale === "ar" ? customer.addressAr : customer.addressEn;

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href="/customers"
            className="am-focus-ring mb-2 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--am-blue-700)]"
          >
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
            {to(locale, "customers.detail.back")}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="am-text-page-title">{name}</h1>
            <StatusBadge
              label={to(
                locale,
                customer.status === "active"
                  ? "ops.status.active"
                  : "ops.status.inactive",
              )}
              tone={customer.status === "active" ? "approved" : "inventory"}
            />
          </div>
          <p
            className="mt-1 font-mono text-[12.5px] text-[var(--am-text-secondary)]"
            dir="ltr"
          >
            {customer.code}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/customers?edit=${encodeURIComponent(customer.id)}`}
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
          >
            <Pencil className="size-3.5" aria-hidden />
            {to(locale, "ops.edit")}
          </Link>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
            onClick={() => {
              const next =
                customer.status === "active" ? "inactive" : "active";
              setCustomerStatus(customer.id, next);
              toast.push(to(locale, "ops.saveSuccess"));
            }}
          >
            <Power className="size-3.5" aria-hidden />
            {to(
              locale,
              customer.status === "active"
                ? "customers.deactivate"
                : "customers.activate",
            )}
          </button>
        </div>
      </div>

      <div className="am-kpi-grid" role="list">
        {(
          [
            [
              "customers.kpi.invoiced",
              [
                formatMoney(summary.invoicedUsd, "USD", locale),
                summary.invoicedEgp > 0
                  ? formatMoney(summary.invoicedEgp, "EGP", locale)
                  : null,
              ]
                .filter(Boolean)
                .join(" · "),
            ],
            [
              "customers.kpi.returned",
              [
                formatMoney(summary.returnedUsd, "USD", locale),
                summary.returnedEgp > 0
                  ? formatMoney(summary.returnedEgp, "EGP", locale)
                  : null,
              ]
                .filter(Boolean)
                .join(" · "),
            ],
            [
              "customers.kpi.receipts",
              [
                formatMoney(summary.receiptsUsd, "USD", locale),
                summary.receiptsEgp > 0
                  ? formatMoney(summary.receiptsEgp, "EGP", locale)
                  : null,
              ]
                .filter(Boolean)
                .join(" · "),
            ],
            [
              "customers.kpi.outstanding",
              [
                formatMoney(summary.outstandingUsd, "USD", locale),
                summary.outstandingEgp > 0
                  ? formatMoney(summary.outstandingEgp, "EGP", locale)
                  : null,
              ]
                .filter(Boolean)
                .join(" · "),
            ],
          ] as const
        ).map(([key, value]) => (
          <div key={key} role="listitem" className="min-w-0">
            <PageSurface fill={false} className="p-3 h-full">
              <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, key)}
              </p>
              <p className="mt-1 text-[18px] font-semibold tabular-nums" dir="ltr">
                {value}
              </p>
            </PageSurface>
          </div>
        ))}
      </div>

      <div
        className="flex flex-wrap gap-1 border-b border-[var(--am-border-default)]"
        role="tablist"
        aria-label={to(locale, "customers.title")}
      >
        {(Object.keys(TAB_KEYS) as CustomerTab[]).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`am-focus-ring rounded-t-[var(--am-radius-md)] px-3 py-2 text-[12.5px] font-semibold ${
              tab === id
                ? "border-b-2 border-[var(--am-blue-700)] text-[var(--am-text-primary)]"
                : "text-[var(--am-text-secondary)]"
            }`}
            onClick={() => selectTab(id)}
          >
            {to(locale, TAB_KEYS[id])}
          </button>
        ))}
      </div>

      {tab === "overview" ? (
        <PageSurface fill={false} className="grid gap-3 p-4 sm:grid-cols-2">
          <Field label={to(locale, "customers.phone")} value={customer.phone} ltr />
          <Field label={to(locale, "customers.email")} value={customer.email} ltr />
          <Field
            label={to(locale, "customers.whatsapp")}
            value={customer.whatsapp}
            ltr
          />
          <Field label={to(locale, "customers.taxId")} value={customer.taxId} ltr />
          <Field
            label={to(locale, "customers.country")}
            value={customer.countryCode}
            ltr
          />
          <Field label={to(locale, "customers.address")} value={address || "—"} />
          <div className="sm:col-span-2">
            <Field
              label={to(locale, "customers.notes")}
              value={customer.notes || "—"}
            />
          </div>
          <p className="sm:col-span-2 text-[11.5px] text-[var(--am-text-secondary)]">
            {to(locale, "customers.statement.note")}
          </p>
        </PageSurface>
      ) : null}

      {tab === "invoices" ? (
        <PageSurface fill className="min-h-0 overflow-hidden">
          {invoices.length === 0 ? (
            <Empty text={to(locale, "customers.empty.invoices")} />
          ) : (
            <Table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>{td(locale, "ops.col.date")}</th>
                  <th>{to(locale, "customers.balance")}</th>
                  <th>{to(locale, "customers.col.status")}</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="font-mono font-semibold" dir="ltr">
                      <Link
                        href={salesInvoicesHref({ highlight: inv.id })}
                        className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                      >
                        {inv.number}
                      </Link>
                    </td>
                    <td dir="ltr">{formatIsoDate(inv.invoiceDate, locale)}</td>
                    <td dir="ltr">
                      {formatMoney(salesInvoiceTotal(inv), inv.currency, locale)}
                    </td>
                    <td>{inv.status}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </PageSurface>
      ) : null}

      {tab === "returns" ? (
        <PageSurface fill className="min-h-0 overflow-hidden">
          {returns.length === 0 ? (
            <Empty text={to(locale, "customers.empty.returns")} />
          ) : (
            <Table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>{td(locale, "ops.col.date")}</th>
                  <th>{to(locale, "customers.col.status")}</th>
                </tr>
              </thead>
              <tbody>
                {returns.map((r) => (
                  <tr key={r.id}>
                    <td className="font-mono font-semibold" dir="ltr">
                      <Link
                        href={salesReturnsHref({ highlight: r.id })}
                        className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                      >
                        {r.number}
                      </Link>
                    </td>
                    <td dir="ltr">{formatIsoDate(r.returnDate, locale)}</td>
                    <td>{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </PageSurface>
      ) : null}

      {tab === "receipts" ? (
        <PageSurface fill className="min-h-0 overflow-hidden">
          {receipts.length === 0 ? (
            <Empty text={to(locale, "customers.empty.receipts")} />
          ) : (
            <Table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>{td(locale, "ops.col.date")}</th>
                  <th>{to(locale, "customers.balance")}</th>
                </tr>
              </thead>
              <tbody>
                {receipts.map((v) => (
                  <tr key={v.id}>
                    <td className="font-mono font-semibold" dir="ltr">
                      <Link
                        href={`/receipts-payments?rp=${encodeURIComponent(v.id)}`}
                        className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                      >
                        {v.number}
                      </Link>
                    </td>
                    <td dir="ltr">{formatIsoDate(v.documentDate, locale)}</td>
                    <td dir="ltr">
                      {formatMoney(v.amount, v.currency, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </PageSurface>
      ) : null}

      {tab === "statement" ? (
        <PageSurface fill className="min-h-0 overflow-hidden">
          <p className="border-b border-[var(--am-border-default)] p-3 text-[11.5px] text-[var(--am-text-secondary)]">
            {to(locale, "customers.statement.note")}
          </p>
          {statement.length === 0 ? (
            <Empty text={to(locale, "customers.empty.statement")} />
          ) : (
            <Table>
              <thead>
                <tr>
                  <th>{td(locale, "ops.col.date")}</th>
                  <th>{td(locale, "ops.col.operation")}</th>
                  <th>{to(locale, "customers.statement.debit")}</th>
                  <th>{to(locale, "customers.statement.credit")}</th>
                </tr>
              </thead>
              <tbody>
                {statement.map((line) => (
                  <tr key={`${line.kind}-${line.id}`}>
                    <td dir="ltr">{formatIsoDate(line.date, locale)}</td>
                    <td>
                      {line.href ? (
                        <Link
                          href={line.href}
                          className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                        >
                          {locale === "ar" ? line.labelAr : line.labelEn}
                        </Link>
                      ) : locale === "ar" ? (
                        line.labelAr
                      ) : (
                        line.labelEn
                      )}
                    </td>
                    <td className="tabular-nums" dir="ltr">
                      {line.debit
                        ? formatMoney(line.debit, line.currency, locale)
                        : "—"}
                    </td>
                    <td className="tabular-nums" dir="ltr">
                      {line.credit
                        ? formatMoney(line.credit, line.currency, locale)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </PageSurface>
      ) : null}

      {tab === "activity" ? (
        <PageSurface fill={false} className="p-3">
          {customerActivity.length === 0 ? (
            <Empty text={to(locale, "customers.empty.activity")} />
          ) : (
            <ul className="grid gap-2">
              {customerActivity.map((ev) => (
                <li
                  key={ev.id}
                  className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-3"
                >
                  <p className="text-[13px] font-semibold">
                    {locale === "ar" ? ev.summaryAr : ev.summaryEn}
                  </p>
                  <p
                    className="mt-1 text-[11.5px] text-[var(--am-text-secondary)]"
                    dir="ltr"
                  >
                    {formatDateTime(ev.createdAt, locale)}
                    {" · "}
                    {locale === "ar" ? ev.actorNameAr : ev.actorNameEn}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </PageSurface>
      ) : null}
    </PageFrame>
  );
}

function Field({
  label,
  value,
  ltr,
}: {
  label: string;
  value: string;
  ltr?: boolean;
}) {
  return (
    <div>
      <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
        {label}
      </p>
      <p className="mt-0.5 text-[13px]" dir={ltr ? "ltr" : undefined}>
        {value || "—"}
      </p>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
      {text}
    </p>
  );
}

function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="am-table w-full min-w-[36rem] text-start text-[12.5px]">
        {children}
      </table>
    </div>
  );
}

export function CustomerDetailsView({ customerId }: { customerId: string }) {
  return (
    <ToastProvider>
      <CustomerDetailsInner customerId={customerId} />
    </ToastProvider>
  );
}
