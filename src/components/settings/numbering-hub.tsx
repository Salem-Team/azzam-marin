"use client";

"use no memo";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  FileDigit,
  Gauge,
  Hash,
  Link2,
  ListOrdered,
  Pencil,
  Sigma,
  Unlink,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import {
  DialogSection,
  Field,
  inputClass,
  RowButton,
  SettingsHistoryCard,
  SettingsPage,
} from "@/components/settings/settings-shared";
import { TableCard } from "@/components/stock-movements/movements-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { TH, THEAD } from "@/components/warehouses/warehouses-shared";
import { tsx, type SettingsHubKey } from "@/i18n/settings-hub";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import { updateDocumentNumbering, useDocumentNumbering } from "@/lib/settings/document-numbering-store";
import {
  formatSequenceNumber,
  NUMBERING_CONNECTED,
  sequenceHeadroom,
  sequenceLowered,
  settingsEvents,
  validateSequence,
} from "@/lib/settings/settings-hub";
import { useLocale } from "@/providers/locale-provider";
import type { DocumentNumberKind, DocumentSequenceConfig } from "@/types/settings";

const kindLabel = (locale: "en" | "ar", k: DocumentNumberKind) => tsx(locale, `sx.dn.kind.${k}` as SettingsHubKey);

function NumberingInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const numbering = useDocumentNumbering();
  const activity = useClientActivity();
  const [editing, setEditing] = useState<DocumentSequenceConfig | null>(null);
  const seqs = numbering.sequences;
  const year = new Date().getFullYear();

  const connected = seqs.filter((s) => NUMBERING_CONNECTED.has(s.kind)).length;
  const issued = seqs.reduce((n, s) => n + Math.max(0, s.nextSequence - 1), 0);
  const tightest = seqs.reduce<DocumentSequenceConfig | null>((m, s) => (!m || sequenceHeadroom(s) < sequenceHeadroom(m) ? s : m), null);
  const history = useMemo(() => settingsEvents(activity, ["document_numbering"], 6), [activity]);

  return (
    <SettingsPage
      icon={Hash}
      title={tsx(locale, "sx.dn.title")}
      subtitle={tsx(locale, "sx.dn.tagline")}
      kpiCount={4}
      kpis={
        <>
          <KpiTile icon={ListOrdered} tone="blue" label={tsx(locale, "sx.dn.kpi.sequences")} value={formatCount(seqs.length, locale)} footer={tsx(locale, "sx.dn.kpi.sequencesFoot")} />
          <KpiTile icon={Link2} tone="green" label={tsx(locale, "sx.dn.kpi.connected")} value={`${connected}/${seqs.length}`} footer={tsx(locale, "sx.dn.kpi.connectedFoot")} />
          <KpiTile icon={Sigma} tone="purple" label={tsx(locale, "sx.dn.kpi.issued")} value={formatCount(issued, locale)} footer={tsx(locale, "sx.dn.kpi.issuedFoot")} />
          <KpiTile
            icon={Gauge}
            tone="orange"
            valueTone="neutral"
            label={tsx(locale, "sx.dn.kpi.headroom")}
            value={tightest ? formatCount(sequenceHeadroom(tightest), locale) : "—"}
            footer={tightest ? `${kindLabel(locale, tightest.kind)} · ${tsx(locale, "sx.dn.kpi.headroomFoot")}` : undefined}
          />
        </>
      }
      honesty={tsx(locale, "sx.dn.honesty")}
    >
      <div className="am-ptr-bottom-grid">
        <div>
          <TableCard title={tsx(locale, "sx.dn.list")} icon={ListOrdered}>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tsx(locale, "sx.dn.col.doc")}</th>
                    <th className={TH}>{tsx(locale, "sx.dn.col.prefix")}</th>
                    <th className={cn(TH, "text-end")}>{tsx(locale, "sx.dn.col.next")}</th>
                    <th className={cn(TH, "text-end")}>{tsx(locale, "sx.dn.col.pad")}</th>
                    <th className={TH}>{tsx(locale, "sx.dn.col.preview")}</th>
                    <th className={TH}>{tsx(locale, "sx.dn.col.status")}</th>
                    <th className={cn(TH, "text-end")}>{tsx(locale, "sx.dn.col.headroom")}</th>
                    <th className={TH}>
                      <span className="sr-only">{tsx(locale, "sx.edit")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--am-border-default)]">
                  {seqs.map((s) => (
                    <tr key={s.kind} className="hover:bg-[var(--am-surface-page)]">
                      <td className="px-3 py-2.5 font-bold text-[var(--am-text-primary)]">{kindLabel(locale, s.kind)}</td>
                      <td className="px-3 py-2.5">
                        <span className="inline-flex h-6 items-center rounded-[6px] bg-[var(--am-blue-100)] px-2 font-mono text-[12px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                          {s.prefix}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-end font-bold tabular-nums">{formatCount(s.nextSequence, locale)}</td>
                      <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]">{s.padLength}</td>
                      <td className="px-3 py-2.5 font-mono text-[12px] font-semibold text-[var(--am-text-primary)]" dir="ltr">
                        {formatSequenceNumber(s, year)}
                      </td>
                      <td className="px-3 py-2.5">
                        <ConnectedPill on={NUMBERING_CONNECTED.has(s.kind)} />
                      </td>
                      <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]">{formatCount(sequenceHeadroom(s), locale)}</td>
                      <td className="px-3 py-2 text-end">
                        <RowButton icon={Pencil} label={tsx(locale, "sx.edit")} onClick={() => setEditing(s)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {seqs.map((s) => (
                <li key={s.kind}>
                  <button type="button" onClick={() => setEditing(s)} className="am-focus-ring flex w-full items-center gap-3 px-3.5 py-3 text-start">
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-blue-100)] font-mono text-[11px] font-extrabold text-[var(--am-blue-700)]" dir="ltr">
                      {s.prefix}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-bold text-[var(--am-text-primary)]">{kindLabel(locale, s.kind)}</span>
                      <span className="block font-mono text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr">
                        {formatSequenceNumber(s, year)}
                      </span>
                    </span>
                    <ConnectedPill on={NUMBERING_CONNECTED.has(s.kind)} />
                  </button>
                </li>
              ))}
            </ul>
          </TableCard>
        </div>
        <div className="flex flex-col gap-3">
          <DashboardCard title={tsx(locale, "sx.dn.format")} icon={<FileDigit className="size-[18px]" aria-hidden />} headerTone="plain" className="!h-auto !flex-none" bodyClassName="flex flex-col gap-2 p-3.5">
            <p dir="ltr" className="flex flex-wrap items-center justify-center gap-1 rounded-[10px] bg-[var(--am-surface-page)] px-2 py-3 font-mono text-[15px] font-extrabold">
              <span className="rounded bg-[var(--am-blue-100)] px-1.5 text-[var(--am-blue-700)]">PO</span>
              <span className="text-[var(--am-text-muted)]">-</span>
              <span className="rounded bg-[color-mix(in_srgb,var(--am-success-600)_12%,transparent)] px-1.5 text-[var(--am-success-600)]">0040</span>
              <span className="text-[var(--am-text-muted)]">-</span>
              <span className="rounded bg-[color-mix(in_srgb,var(--am-purple-600)_12%,transparent)] px-1.5 text-[var(--am-purple-600)]">{year}</span>
            </p>
            <p className="text-center text-[11.5px] text-[var(--am-text-secondary)]">{tsx(locale, "sx.dn.formatBody")}</p>
          </DashboardCard>
          <SettingsHistoryCard events={history} entityType="document_numbering" className="!h-auto flex-1" />
        </div>
      </div>

      {editing ? (
        <SequenceDialog
          config={editing}
          all={seqs}
          onClose={() => setEditing(null)}
          onSave={(next) => {
            updateDocumentNumbering(seqs.map((s) => (s.kind === next.kind ? next : s)));
            toast.push(tsx(locale, "sx.saved"));
            setEditing(null);
          }}
        />
      ) : null}
    </SettingsPage>
  );
}

function ConnectedPill({ on }: { on: boolean }) {
  const { locale } = useLocale();
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2 text-[11px] font-bold",
        on
          ? "bg-[color-mix(in_srgb,var(--am-success-600)_10%,var(--am-surface-raised))] text-[var(--am-success-600)]"
          : "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]",
      )}
    >
      {on ? <Link2 className="size-3" aria-hidden /> : <Unlink className="size-3" aria-hidden />}
      {tsx(locale, on ? "sx.dn.connected" : "sx.dn.notConnected")}
    </span>
  );
}

function SequenceDialog({
  config,
  all,
  onClose,
  onSave,
}: {
  config: DocumentSequenceConfig;
  all: readonly DocumentSequenceConfig[];
  onClose: () => void;
  onSave: (next: DocumentSequenceConfig) => void;
}) {
  const { locale } = useLocale();
  const [prefix, setPrefix] = useState(config.prefix);
  const [next, setNext] = useState(String(config.nextSequence));
  const [pad, setPad] = useState(config.padLength);
  const [confirmLower, setConfirmLower] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const year = new Date().getFullYear();

  const candidate: DocumentSequenceConfig = {
    kind: config.kind,
    prefix: prefix.trim().toUpperCase(),
    nextSequence: Number(next),
    padLength: pad,
  };
  const errs = validateSequence(candidate, all);
  const lowered = errs.length === 0 && sequenceLowered(config, candidate);
  const unchanged = candidate.prefix === config.prefix && candidate.nextSequence === config.nextSequence && candidate.padLength === config.padLength;
  const firstErr = (codes: string[]) => {
    const e = errs.find((x) => codes.includes(x));
    return submitted && e ? tsx(locale, `sx.dn.err.${e}` as SettingsHubKey) : null;
  };

  function save() {
    setSubmitted(true);
    if (errs.length) return;
    if (lowered && !confirmLower) return;
    if (unchanged) {
      onClose();
      return;
    }
    onSave(candidate);
  }

  const preview = errs.length
    ? []
    : [0, 1, 2].map((i) => formatSequenceNumber({ ...candidate, nextSequence: candidate.nextSequence + i }, year));

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="xl"
      variant="brand"
      icon={<Pencil className="size-[18px]" aria-hidden />}
      title={tsx(locale, "sx.dn.editTitle")}
      subtitle={kindLabel(locale, config.kind)}
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={
        <div className="flex w-full flex-wrap justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tsx(locale, "sx.cancel")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={save} disabled={lowered && !confirmLower}>
            <Check className="size-4" aria-hidden />
            {tsx(locale, "sx.save")}
          </button>
        </div>
      }
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            save();
          }
        }}
        className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]"
      >
        <aside className="flex min-w-0 flex-col gap-2.5 self-start rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 shadow-[var(--am-shadow-sm)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.03em] text-[var(--am-text-muted)]">{tsx(locale, "sx.dn.live")}</p>
          {preview.length ? (
            <ol className="flex flex-col gap-1.5">
              {preview.map((p, i) => (
                <li
                  key={p}
                  dir="ltr"
                  className={cn(
                    "rounded-[8px] px-2.5 py-1.5 font-mono text-[13px] font-bold",
                    i === 0 ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
                  )}
                >
                  {p}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[12px] text-[var(--am-text-muted)]">—</p>
          )}
          <ConnectedPill on={NUMBERING_CONNECTED.has(config.kind)} />
          {!NUMBERING_CONNECTED.has(config.kind) ? <p className="text-[11px] leading-snug text-[var(--am-text-muted)]">{tsx(locale, "sx.dn.notWiredNote")}</p> : null}
        </aside>

        <div className="flex min-w-0 flex-col gap-3.5">
          <DialogSection n={1} title={tsx(locale, "sx.dn.prefix")}>
            <Field id="dn-prefix" label={tsx(locale, "sx.dn.prefix")} required error={firstErr(["prefixRequired", "prefixFormat", "prefixDuplicate"])} hint={tsx(locale, "sx.dn.prefixHint")}>
              <input
                id="dn-prefix"
                dir="ltr"
                autoFocus
                maxLength={6}
                value={prefix}
                onChange={(e) => setPrefix(e.target.value.toUpperCase().replace(/\s/g, ""))}
                className={cn(inputClass(firstErr(["prefixRequired", "prefixFormat", "prefixDuplicate"])), "font-mono font-bold uppercase")}
              />
            </Field>
          </DialogSection>
          <DialogSection n={2} title={tsx(locale, "sx.dn.next")}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="dn-next" label={tsx(locale, "sx.dn.next")} required error={firstErr(["nextInvalid", "overflow"])}>
                <input
                  id="dn-next"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  dir="ltr"
                  value={next}
                  onChange={(e) => {
                    setNext(e.target.value);
                    setConfirmLower(false);
                  }}
                  className={cn(inputClass(firstErr(["nextInvalid", "overflow"])), "tabular-nums")}
                />
              </Field>
              <Field id="dn-pad" label={tsx(locale, "sx.dn.pad")} required error={firstErr(["padInvalid"])}>
                <div role="radiogroup" aria-label={tsx(locale, "sx.dn.pad")} className="flex flex-wrap gap-1">
                  {[3, 4, 5, 6, 7, 8].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={pad === n}
                      onClick={() => setPad(n)}
                      className={cn(
                        "am-focus-ring h-9 min-w-9 rounded-[8px] border px-2 text-[13px] font-bold tabular-nums am-transition-colors",
                        pad === n
                          ? "border-[var(--am-blue-700)] bg-[var(--am-blue-700)] text-white"
                          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)] hover:border-[var(--am-blue-700)]",
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </Field>
            </div>
            {lowered ? (
              <div role="alert" className="mt-3 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_40%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2">
                <p className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--am-warning-600)]">
                  <AlertTriangle className="size-4" aria-hidden />
                  {tsx(locale, "sx.dn.lowerWarn")}
                </p>
                <label className="mt-1.5 flex items-center gap-2 text-[12px] font-semibold text-[var(--am-text-primary)]">
                  <input type="checkbox" checked={confirmLower} onChange={(e) => setConfirmLower(e.target.checked)} className="size-4 accent-[var(--am-warning-600)]" />
                  {tsx(locale, "sx.dn.lowerConfirm")}
                </label>
              </div>
            ) : null}
          </DialogSection>
        </div>
      </form>
    </ModalDialog>
  );
}

export function NumberingHub() {
  return (
    <ToastProvider>
      <NumberingInner />
    </ToastProvider>
  );
}
