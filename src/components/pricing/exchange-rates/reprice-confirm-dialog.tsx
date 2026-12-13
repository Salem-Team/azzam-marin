"use client";

"use no memo";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, CircleAlert, RefreshCcw, Workflow } from "lucide-react";

import { formatSignedPct, formatRate, personName } from "@/components/pricing/exchange-rates/exchange-rates-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { tfx } from "@/i18n/exchange-rates-hub";
import {
  applyAutoReprice,
  dryRunAutoReprice,
  listActiveFxLinkedRules,
} from "@/lib/automatic-repricing-store";
import { formatCount } from "@/lib/format";
import { countCatalogSellEgpFxChanges, syncCatalogSellEgpFromApprovedFx } from "@/lib/items-store";
import { autoRepriceRuleDetailsHref } from "@/lib/record-routes";
import { useLocale } from "@/providers/locale-provider";
import type { ExchangeRateRecord } from "@/types/exchange-rate";

export interface PendingReprice {
  rate: ExchangeRateRecord;
  previous: ExchangeRateRecord | null;
}

/**
 * TA-29-01 — after a new approved rate is saved, offer FX-linked repricing.
 * Never silent: nothing changes unless the user confirms (TA-29-07).
 */
export function RepriceConfirmDialog({ pending, onClose }: { pending: PendingReprice | null; onClose: () => void }) {
  if (!pending) return null;
  return <RepriceConfirmSession key={pending.rate.id} pending={pending} onClose={onClose} />;
}

function RepriceConfirmSession({ pending, onClose }: { pending: PendingReprice; onClose: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [preview] = useState(() =>
    listActiveFxLinkedRules().map((rule) => {
      let lines = 0;
      let changed = 0;
      try {
        const dry = dryRunAutoReprice(rule.id);
        lines = dry.length;
        changed = dry.filter((l) => l.status === "change").length;
      } catch {
        /* preview is best-effort; apply reports the real result */
      }
      return { rule, lines, changed };
    }),
  );
  const { rate, previous } = pending;
  // Confirming also rewrites catalog EGP sell prices — count them up front (EQ-44).
  const [catalogChanges] = useState(() => countCatalogSellEgpFxChanges({ egpPerUsd: pending.rate.egpPerUsd }));
  const pct = previous && previous.egpPerUsd > 0 ? ((rate.egpPerUsd - previous.egpPerUsd) / previous.egpPerUsd) * 100 : null;
  const totalLines = preview.reduce((s, p) => s + p.changed, 0);

  function apply() {
    if (busy) return;
    setBusy(true);
    try {
      // Rules with catalog sync on update some catalog prices themselves, so count
      // the catalog before and after the whole apply, not the last step only.
      const catalogBefore = countCatalogSellEgpFxChanges({ egpPerUsd: rate.egpPerUsd });
      let lines = 0;
      for (const rule of listActiveFxLinkedRules()) {
        lines += applyAutoReprice(rule.id).length;
      }
      syncCatalogSellEgpFromApprovedFx({
        egpPerUsd: rate.egpPerUsd,
        reasonEn: "Catalog sell EGP synced after FX update confirmation",
        reasonAr: "مزامنة أسعار البيع بالجنيه بعد تأكيد تحديث سعر الصرف",
      });
      const catalog = catalogBefore - countCatalogSellEgpFxChanges({ egpPerUsd: rate.egpPerUsd });
      toast.push(
        tfx(locale, "fx.reprice.done")
          .replace("{n}", formatCount(lines, locale))
          .replace("{c}", formatCount(catalog, locale)),
      );
    } catch {
      toast.push(tfx(locale, "fx.toast.error"), "error");
    } finally {
      setBusy(false);
      onClose();
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      onRequestClose={() => !busy}
      size="lg"
      variant="brand"
      layer={90}
      icon={<RefreshCcw className="size-5" aria-hidden />}
      title={tfx(locale, "fx.reprice.title")}
      subtitle={
        <span className="inline-flex items-center gap-1.5" dir="ltr">
          <span className="text-white/80">{previous ? formatRate(previous.egpPerUsd, locale) : "—"}</span>
          <ArrowRight className="size-3.5" aria-hidden />
          <span className="font-bold text-white">{formatRate(rate.egpPerUsd, locale)}</span>
          <span className="text-white/80">EGP/USD</span>
          {pct != null ? <span className="font-bold text-white">({formatSignedPct(pct, locale)})</span> : null}
        </span>
      }
      bodyClassName="bg-[var(--am-surface-page)]"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-[11.5px] font-medium text-[var(--am-text-muted)]">{tfx(locale, "fx.reprice.never")}</span>
          <div className="flex gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" disabled={busy} onClick={onClose}>
              {tfx(locale, "fx.reprice.later")}
            </button>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" disabled={busy} onClick={apply}>
              <Check className="size-4" aria-hidden />
              {tfx(locale, "fx.reprice.apply")}
            </button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-[13px] font-medium text-[var(--am-text-primary)]">{tfx(locale, "fx.reprice.body")}</p>
        <div className="overflow-hidden rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)]">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--am-border-default)] px-3.5 py-2">
            <span className="flex items-center gap-2 text-[12px] font-bold text-[var(--am-text-primary)]">
              <Workflow className="size-4 text-[var(--am-blue-700)]" aria-hidden />
              {tfx(locale, "fx.reprice.rules")}
            </span>
            <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
              {formatCount(totalLines, locale)} {tfx(locale, "fx.reprice.changing")}
            </span>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)]">
            {preview.map(({ rule, lines, changed }) => (
              <li key={rule.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <Link
                  href={autoRepriceRuleDetailsHref(rule.id)}
                  className="am-focus-ring min-w-0 truncate rounded text-[12.5px] font-bold text-[var(--am-text-primary)] hover:text-[var(--am-blue-700)]"
                >
                  {personName(locale, rule.nameEn, rule.nameAr)}
                </Link>
                <span className="shrink-0 text-[11.5px] tabular-nums text-[var(--am-text-secondary)]">
                  {formatCount(lines, locale)} {tfx(locale, "fx.lines")} · {formatCount(changed, locale)} {tfx(locale, "fx.reprice.changing")}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="flex items-start gap-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]">
          <CircleAlert className="mt-px size-3.5 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
          <span>
            <span className="font-bold tabular-nums text-[var(--am-text-primary)]">
              {tfx(locale, "fx.reprice.catalogCount").replace("{n}", formatCount(catalogChanges, locale))}
            </span>{" "}
            {tfx(locale, "fx.reprice.catalog")}
          </span>
        </p>
      </div>
    </ModalDialog>
  );
}
