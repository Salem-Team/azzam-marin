"use client";

"use no memo";

import { useState } from "react";

import { ExchangeRateFormDialog } from "@/components/pricing/exchange-rates/exchange-rate-form-dialog";
import { RepriceConfirmDialog, type PendingReprice } from "@/components/pricing/exchange-rates/reprice-confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { tfx } from "@/i18n/exchange-rates-hub";
import { listActiveFxLinkedRules } from "@/lib/automatic-repricing-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { currentApprovedRate, type RateRow } from "@/lib/exchange-rates-overview";
import { listExchangeRates } from "@/lib/exchange-rates-store";
import { formatIsoDate } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";
import type { ExchangeRateRecord } from "@/types/exchange-rate";

/**
 * Add / edit dialog + the TA-29-01 confirm-reprice step, shared by the hub and
 * the record page. Reprice is offered only when the saved rate became the
 * current approved rate (repricing always uses the approved rate).
 */
export function useRateEditor(options?: { onCreated?: (record: ExchangeRateRecord) => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const [form, setForm] = useState<{ editing: RateRow | null; current: ExchangeRateRecord | null } | null>(null);
  const [pending, setPending] = useState<PendingReprice | null>(null);

  function approvedNow() {
    return currentApprovedRate(listExchangeRates(), todayIsoDate());
  }

  function openCreate() {
    setForm({ editing: null, current: approvedNow() });
  }

  function openEdit(row: RateRow) {
    setForm({ editing: row, current: approvedNow() });
  }

  function handleSaved(record: ExchangeRateRecord, mode: "create" | "update", previous: ExchangeRateRecord | null) {
    if (mode === "update") {
      toast.push(tfx(locale, "fx.toast.updated"));
      return;
    }
    const nowCurrent = approvedNow();
    if (nowCurrent?.id !== record.id) {
      toast.push(
        record.effectiveDate > todayIsoDate()
          ? tfx(locale, "fx.toast.scheduled").replace("{date}", formatIsoDate(record.effectiveDate, locale))
          : tfx(locale, "fx.toast.backdated"),
      );
      options?.onCreated?.(record);
      return;
    }
    toast.push(tfx(locale, "fx.toast.created"));
    options?.onCreated?.(record);
    if (listActiveFxLinkedRules().length > 0) {
      setForm(null);
      setPending({ rate: record, previous: previous && previous.id !== record.id ? previous : null });
    }
  }

  const node = (
    <>
      <ExchangeRateFormDialog
        open={form != null}
        editing={form?.editing ?? null}
        current={form?.current ?? null}
        onClose={() => setForm(null)}
        onSaved={(record, mode) => handleSaved(record, mode, form?.current ?? null)}
        onRecordNew={() => setForm({ editing: null, current: approvedNow() })}
      />
      <RepriceConfirmDialog pending={pending} onClose={() => setPending(null)} />
    </>
  );

  return { openCreate, openEdit, node };
}
