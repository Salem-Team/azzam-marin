"use client";

import { useRef, useState, type ReactNode } from "react";
import { BadgeCheck, CircleAlert, Pencil, UserPlus } from "lucide-react";

import { HUB_INPUT, Segmented } from "@/components/finance/finance-hub-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { useToast } from "@/components/ui/toast";
import { salespersonErrorMessage, tsp } from "@/i18n/salespeople";
import { cn } from "@/lib/cn";
import {
  createJobTitle,
  createSalesperson,
  updateJobTitle,
  updateSalesperson,
  useJobTitles,
} from "@/lib/salespeople-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { useLocale } from "@/providers/locale-provider";
import type { JobTitleRecord, SalespersonRecord, SalespersonStatus } from "@/types/salesperson";

function Field({ label, required, className, children }: { label: string; required?: boolean; className?: string; children: ReactNode }) {
  return (
    <label className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">
        {label}
        {required ? <span className="ms-0.5 text-[var(--am-danger-600)]">*</span> : null}
      </span>
      {children}
    </label>
  );
}

function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--am-danger-600)] sm:col-span-2">
      <CircleAlert className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

function StatusSwitch({ value, onChange }: { value: SalespersonStatus; onChange: (s: SalespersonStatus) => void }) {
  const { locale } = useLocale();
  return (
    <Segmented
      value={value}
      onChange={onChange}
      ariaLabel={tsp(locale, "sp.f.status")}
      options={[
        { id: "active", label: tsp(locale, "sp.status.active") },
        { id: "inactive", label: tsp(locale, "sp.status.inactive") },
      ]}
    />
  );
}

export function SalespersonFormDialog({ open, editing, onClose, onSaved }: { open: boolean; editing?: SalespersonRecord; onClose: () => void; onSaved?: (p: SalespersonRecord) => void }) {
  if (!open) return null;
  return <PersonBody editing={editing} onClose={onClose} onSaved={onSaved} />;
}

function PersonBody({ editing, onClose, onSaved }: { editing?: SalespersonRecord; onClose: () => void; onSaved?: (p: SalespersonRecord) => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const titles = useJobTitles();
  const lock = useRef(createSubmitLock());
  const [nameEn, setNameEn] = useState(editing?.nameEn ?? "");
  const [nameAr, setNameAr] = useState(editing?.nameAr ?? "");
  const [jobTitleId, setJobTitleId] = useState(editing?.jobTitleId ?? "");
  const [phone, setPhone] = useState(editing?.phone ?? "");
  const [status, setStatus] = useState<SalespersonStatus>(editing?.status ?? "active");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (!lock.current.tryAcquire()) return;
    try {
      const values = { nameEn, nameAr, jobTitleId, phone, status, notes };
      const saved = editing ? updateSalesperson(editing.id, values) : createSalesperson(values);
      toast.push(tsp(locale, "sp.saved"), "success");
      onSaved?.(saved);
      onClose();
    } catch (e) {
      setError(salespersonErrorMessage(locale, e));
    } finally {
      lock.current.release();
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="md"
      variant="brand"
      icon={editing ? <Pencil className="size-[18px]" aria-hidden /> : <UserPlus className="size-[18px]" aria-hidden />}
      title={tsp(locale, editing ? "sp.f.title.edit" : "sp.f.title.create")}
      subtitle={editing ? <span dir="ltr" className="font-mono font-bold text-white">{editing.code}</span> : undefined}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tsp(locale, "sp.cancel")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={submit}>
            {tsp(locale, "sp.save")}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={tsp(locale, "sp.f.nameAr")} required>
          <input type="text" dir="rtl" className={HUB_INPUT} value={nameAr} onChange={(e) => { setError(null); setNameAr(e.target.value); }} />
        </Field>
        <Field label={tsp(locale, "sp.f.nameEn")}>
          <input type="text" dir="ltr" className={HUB_INPUT} value={nameEn} onChange={(e) => { setError(null); setNameEn(e.target.value); }} />
        </Field>
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{tsp(locale, "sp.f.jobTitle")}</span>
          <SearchableEntitySelect
            value={jobTitleId}
            onChange={setJobTitleId}
            options={[
              { id: "", label: "—" },
              ...titles
                .filter((t) => t.status === "active" || t.id === jobTitleId)
                .map((t) => ({ id: t.id, label: locale === "ar" ? t.nameAr || t.nameEn : t.nameEn || t.nameAr, keywords: `${t.nameEn} ${t.nameAr}` })),
            ]}
            label={tsp(locale, "sp.f.jobTitle")}
            placeholder="—"
            searchPlaceholder={tsp(locale, "sp.f.jobTitle")}
          />
        </div>
        <Field label={tsp(locale, "sp.f.phone")}>
          <input type="tel" dir="ltr" className={HUB_INPUT} value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
          <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{tsp(locale, "sp.f.status")}</span>
          <StatusSwitch value={status} onChange={setStatus} />
        </div>
        <Field label={tsp(locale, "sp.f.notes")} className="sm:col-span-2">
          <input type="text" dir="auto" className={HUB_INPUT} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <ErrorLine message={error} />
      </div>
    </ModalDialog>
  );
}

export function JobTitleFormDialog({ open, editing, onClose }: { open: boolean; editing?: JobTitleRecord; onClose: () => void }) {
  if (!open) return null;
  return <TitleBody editing={editing} onClose={onClose} />;
}

function TitleBody({ editing, onClose }: { editing?: JobTitleRecord; onClose: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const lock = useRef(createSubmitLock());
  const [nameEn, setNameEn] = useState(editing?.nameEn ?? "");
  const [nameAr, setNameAr] = useState(editing?.nameAr ?? "");
  const [status, setStatus] = useState<SalespersonStatus>(editing?.status ?? "active");
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (!lock.current.tryAcquire()) return;
    try {
      const values = { nameEn, nameAr, status };
      if (editing) updateJobTitle(editing.id, values);
      else createJobTitle(values);
      toast.push(tsp(locale, "sp.saved"), "success");
      onClose();
    } catch (e) {
      setError(salespersonErrorMessage(locale, e));
    } finally {
      lock.current.release();
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="md"
      variant="brand"
      icon={<BadgeCheck className="size-[18px]" aria-hidden />}
      title={tsp(locale, editing ? "sp.f.titleEdit" : "sp.f.titleCreate")}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tsp(locale, "sp.cancel")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={submit}>
            {tsp(locale, "sp.save")}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={tsp(locale, "sp.f.nameAr")} required>
          <input type="text" dir="rtl" className={HUB_INPUT} value={nameAr} onChange={(e) => { setError(null); setNameAr(e.target.value); }} />
        </Field>
        <Field label={tsp(locale, "sp.f.nameEn")}>
          <input type="text" dir="ltr" className={HUB_INPUT} value={nameEn} onChange={(e) => { setError(null); setNameEn(e.target.value); }} />
        </Field>
        <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
          <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{tsp(locale, "sp.f.status")}</span>
          <StatusSwitch value={status} onChange={setStatus} />
        </div>
        <ErrorLine message={error} />
      </div>
    </ModalDialog>
  );
}
